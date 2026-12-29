// Package payment: orders, the Provider abstraction, the dev-only MockProvider and doit.id QRIS.
//
// The active environment is chosen by an admin (payment_settings.mode):
//   - mock:       simulated payment, only when APP_ENV=development
//   - sandbox:    doit.id with the pb_test_… key  (orders.gateway = "doit_sandbox")
//   - production: doit.id with the pb_live_… key  (orders.gateway = "doit")
//
// Existing orders always talk to the environment they were created in (by their gateway), so
// switching the mode never strands a pending payment.
package payment

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"ikatan.live/backend/internal/invitation"
	"ikatan.live/backend/internal/platform/audit"
	"ikatan.live/backend/internal/platform/config"
	"ikatan.live/backend/internal/platform/db"
	"ikatan.live/backend/internal/platform/httpx"
)

// Provider is one payment environment.
type Provider interface {
	Name() string // value stored in orders.gateway
	// CreateCharge registers the charge (o.ID is already set); returns gateway_ref, client instructions, expiry.
	CreateCharge(ctx context.Context, o *Order) (ref string, instructions map[string]any, expiresAt *time.Time, err error)
	// GetStatus re-checks the transaction at the gateway ("paid" | "pending" | "expired" | "failed" | "refunded").
	GetStatus(ctx context.Context, ref string) (string, error)
}

type MockProvider struct{}

func (MockProvider) Name() string { return "mock" }
func (MockProvider) CreateCharge(_ context.Context, o *Order) (string, map[string]any, *time.Time, error) {
	return "MOCK-" + uuid.NewString(), map[string]any{
		"mode":    "simulation",
		"message": "Mode development: pembayaran disimulasikan. Pilih metode lalu tekan \"Simulasikan bayar\".",
		"methods": []string{"va_bca", "va_mandiri", "qris", "gopay", "ovo"},
	}, nil, nil
}
func (MockProvider) GetStatus(context.Context, string) (string, error) { return "paid", nil }

// DoitProvider creates QRIS payments at doit.id for one environment.
type DoitProvider struct {
	Env     string // sandbox | production
	Client  *DoitClient
	AppBase string
}

func (p DoitProvider) Name() string {
	if p.Env == "production" {
		return "doit"
	}
	return "doit_sandbox"
}

func (p DoitProvider) CreateCharge(ctx context.Context, o *Order) (string, map[string]any, *time.Time, error) {
	pay, err := p.Client.CreatePayment(ctx, "order-"+o.ID.String(), CreateQRIS{
		Amount:    o.AmountIDR,
		Rail:      "qris",
		Reference: "IKT-" + o.ID.String(),
		ExpiresIn: 3600,
		ReturnURL: p.AppBase + "/dashboard/" + o.InvitationID.String() + "?tab=bayar",
		Metadata:  map[string]any{"order_id": o.ID.String(), "invitation_id": o.InvitationID.String(), "type": o.Type, "package": o.PackageCode},
	})
	if err != nil {
		return "", nil, nil, err
	}
	return pay.ID, map[string]any{
		"mode":        "qris",
		"provider":    "doit",
		"environment": p.Env,
		"payment_id":  pay.ID,
		"hosted_url":  pay.HostedURL,
	}, pay.ExpiresAt, nil
}

func (p DoitProvider) GetStatus(ctx context.Context, ref string) (string, error) {
	pay, err := p.Client.GetPayment(ctx, ref)
	if err != nil {
		return "", err
	}
	return pay.Status, nil
}

type Order struct {
	ID           uuid.UUID  `json:"id"`
	InvitationID uuid.UUID  `json:"invitation_id"`
	Type         string     `json:"type"`
	PackageCode  string     `json:"package"`
	AmountIDR    int        `json:"amount_idr"`
	Status       string     `json:"status"`
	Gateway      string     `json:"gateway"`
	GatewayRef   string     `json:"-"`
	PaidAt       *time.Time `json:"paid_at"`
	ExpiresAt    *time.Time `json:"expires_at"`
	CreatedAt    time.Time  `json:"created_at"`
	// NeedsApproval: a test-mode payment by a non-admin; once paid it waits in "review" for an admin.
	NeedsApproval bool           `json:"needs_approval"`
	Instructions  map[string]any `json:"instructions,omitempty"`
}

type Service struct {
	db   *db.DB
	cfg  *config.Config
	invs *invitation.Service
}

func NewService(d *db.DB, cfg *config.Config, invs *invitation.Service) *Service {
	return &Service{db: d, cfg: cfg, invs: invs}
}

// Mode is the admin-selected payment environment.
func (s *Service) Mode(ctx context.Context) (string, error) {
	m, _, err := s.settings(ctx)
	return m, err
}

// Who may use the test modes (mock/sandbox): see migration 0008.
const (
	AccessAdmins   = "admins"
	AccessApproval = "approval"
	AccessOpen     = "open"
)

// settings returns the mode and who may use the test modes.
func (s *Service) settings(ctx context.Context) (mode, testAccess string, err error) {
	err = s.db.QueryRow(ctx, `SELECT mode, test_access FROM payment_settings`).Scan(&mode, &testAccess)
	if db.IsNoRows(err) {
		return "mock", AccessAdmins, nil
	}
	return mode, testAccess, err
}

// IsTestGateway: orders on these gateways are paid without real money.
func IsTestGateway(gw string) bool { return gw == "mock" || gw == "doit_sandbox" }

var errTesting = httpx.NewError(http.StatusServiceUnavailable, "PAYMENT_TESTING",
	"Pembayaran online sedang dalam uji coba dan belum dibuka untuk umum. Coba lagi nanti atau hubungi admin.")

// minAmountIDR: doit.id/QRIS refuse tiny charges; a 0 or negative amount means the package prices are wrong.
const minAmountIDR = 1000

var errUnavailable = httpx.NewError(http.StatusServiceUnavailable, "PAYMENT_UNAVAILABLE", "Pembayaran sedang tidak tersedia. Coba lagi nanti atau hubungi admin.")

func (s *Service) doit(env string) (DoitProvider, bool) {
	k := s.cfg.Doit[env]
	if k.APIKey == "" {
		return DoitProvider{}, false
	}
	return DoitProvider{Env: env, Client: NewDoitClient(s.cfg.DoitBaseURL, k.APIKey), AppBase: s.cfg.BaseURL}, true
}

// active returns the provider for new orders and whether a payment on it must wait for admin
// approval. In a test mode, a non-admin is refused (access "admins") or held for approval ("approval"),
// so nobody gets a paid invitation from simulated/sandbox money without an admin's say-so.
func (s *Service) active(ctx context.Context, isAdmin bool) (Provider, bool, error) {
	mode, access, err := s.settings(ctx)
	if err != nil {
		return nil, false, err
	}
	needsApproval := false
	if mode != "production" && !isAdmin {
		switch access {
		case AccessOpen:
		case AccessApproval:
			needsApproval = true
		default:
			return nil, false, errTesting
		}
	}
	switch mode {
	case "mock":
		if s.cfg.MockPaymentEnabled() {
			return MockProvider{}, needsApproval, nil
		}
	case "sandbox", "production":
		if p, ok := s.doit(mode); ok {
			return p, needsApproval, nil
		}
	}
	return nil, false, errUnavailable
}

// providerFor returns the provider an existing order belongs to.
func (s *Service) providerFor(gateway string) (Provider, bool) {
	switch gateway {
	case "mock":
		return MockProvider{}, true
	case "doit_sandbox":
		return s.doit("sandbox")
	case "doit":
		return s.doit("production")
	}
	return nil, false
}

func price(ctx context.Context, q db.Querier, code string) (int, error) {
	var p int
	err := q.QueryRow(ctx, `SELECT price_idr FROM packages WHERE code=$1`, code).Scan(&p)
	if db.IsNoRows(err) {
		return 0, httpx.Validation(map[string]string{"package": "Paket tidak dikenal"})
	}
	return p, err
}

type gwRef struct{ gw, ref string }

// CreateOrder computes the amount server-side; the client never sends a price.
func (s *Service) CreateOrder(ctx context.Context, owner, invID uuid.UUID, isAdmin bool, typ, pkg string) (*Order, error) {
	prov, needsApproval, err := s.active(ctx, isAdmin)
	if err != nil {
		return nil, err
	}
	var o *Order
	var superseded []gwRef
	var charged *gwRef // gateway bill created inside the tx: cancelled again if the tx fails
	err = s.db.WithTx(ctx, func(tx pgx.Tx) error {
		var locked uuid.UUID
		if err := tx.QueryRow(ctx, `SELECT id FROM invitations WHERE id=$1 AND owner_id=$2 FOR UPDATE`, invID, owner).Scan(&locked); err != nil {
			if db.IsNoRows(err) {
				return httpx.ErrNotFound
			}
			return err
		}
		inv, err := s.invs.Get(ctx, tx, owner, invID)
		if err != nil {
			return err
		}
		var inReview bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM orders WHERE invitation_id=$1 AND status='review')`, invID).Scan(&inReview); err != nil {
			return err
		}
		if inReview {
			return httpx.NewError(http.StatusConflict, "ORDER_IN_REVIEW", "Pembayaran Anda sudah diterima dan sedang menunggu persetujuan admin.")
		}
		amount := 0
		switch typ {
		case "new":
			if inv.IsPaid() {
				return httpx.NewError(http.StatusConflict, "ALREADY_PAID", "Undangan ini sudah dibayar")
			}
			if pkg != "basic" && pkg != "premium" && pkg != "custom" {
				return httpx.Validation(map[string]string{"package": "Pilih Basic, Premium, atau Desain Sendiri"})
			}
			// the cheap Desain Sendiri package only covers the customer's own design, not our themes
			if pkg == "custom" && inv.TemplateTier != "custom" {
				return httpx.Validation(map[string]string{"package": "Paket Desain Sendiri hanya untuk tema Desain Sendiri (video atau HTML)"})
			}
			if amount, err = price(ctx, tx, pkg); err != nil {
				return err
			}
		case "upgrade":
			if !inv.IsPaid() || inv.PackageCode != "basic" {
				return httpx.NewError(http.StatusConflict, "UPGRADE_NOT_APPLICABLE", "Upgrade hanya untuk undangan Basic yang sudah dibayar")
			}
			pkg = "premium"
			pp, err := price(ctx, tx, "premium")
			if err != nil {
				return err
			}
			pb, err := price(ctx, tx, "basic")
			if err != nil {
				return err
			}
			amount = pp - pb
		default:
			return httpx.Validation(map[string]string{"type": "Tipe order tidak valid"})
		}
		if amount < minAmountIDR {
			return httpx.NewError(http.StatusConflict, "PRICE_INVALID", "Harga paket belum diatur dengan benar. Hubungi admin.")
		}
		// supersede older pending orders for this invitation (their gateway bills are cancelled after commit)
		rows, err := tx.Query(ctx, `UPDATE orders SET status='cancelled' WHERE invitation_id=$1 AND status='pending' RETURNING gateway, gateway_ref`, invID)
		if err != nil {
			return err
		}
		for rows.Next() {
			var x gwRef
			if err := rows.Scan(&x.gw, &x.ref); err != nil {
				rows.Close()
				return err
			}
			superseded = append(superseded, x)
		}
		rows.Close()
		if err := rows.Err(); err != nil {
			return err
		}
		o = &Order{ID: uuid.New(), InvitationID: invID, Type: typ, PackageCode: pkg, AmountIDR: amount, Status: "pending", Gateway: prov.Name(), NeedsApproval: needsApproval}
		ref, instr, exp, err := prov.CreateCharge(ctx, o)
		if err != nil {
			return gatewayErr(err)
		}
		charged = &gwRef{prov.Name(), ref}
		o.GatewayRef, o.Instructions, o.ExpiresAt = ref, instr, exp
		return tx.QueryRow(ctx, `INSERT INTO orders (id, invitation_id, type, package_code, amount_idr, gateway, gateway_ref, instructions, expires_at, needs_approval)
			VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING created_at`, o.ID, invID, typ, pkg, amount, o.Gateway, ref, instr, exp, needsApproval).Scan(&o.CreatedAt)
	})
	if err != nil {
		if charged != nil {
			s.cancelAtGateway([]gwRef{*charged}) // never leave a payable bill with no order behind it
		}
		return nil, err
	}
	s.cancelAtGateway(superseded)
	return o, nil
}

// cancelAtGateway best-effort cancels superseded doit bills so an old QR can't be paid by mistake.
func (s *Service) cancelAtGateway(list []gwRef) {
	for _, x := range list {
		p, ok := s.providerFor(x.gw)
		if !ok {
			continue
		}
		dp, isDoit := p.(DoitProvider)
		if !isDoit {
			continue
		}
		go func(ref string) {
			ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
			defer cancel()
			_ = dp.Client.Cancel(ctx, ref)
		}(x.ref)
	}
}

func gatewayErr(err error) error {
	if _, ok := err.(*httpx.Error); ok {
		return err
	}
	return httpx.NewError(http.StatusBadGateway, "GATEWAY_ERROR", "Gagal menghubungi penyedia pembayaran. Coba lagi sebentar lagi.")
}

// MarkPaid is idempotent: a second call for the same gateway_ref is a no-op.
// A late payment on a cancelled (superseded/expired) order is still accepted when the invitation still
// needs it; otherwise it is reported as LATE_PAYMENT so an admin can refund it. An order that needs
// approval goes to "review" instead of "paid" and changes nothing on the invitation until approved.
func (s *Service) MarkPaid(ctx context.Context, r *http.Request, ref string) (*Order, error) {
	var o Order
	applied := false
	err := s.db.WithTx(ctx, func(tx pgx.Tx) error {
		err := tx.QueryRow(ctx, `SELECT id, invitation_id, type, package_code, amount_idr, status, gateway, paid_at, created_at, needs_approval
			FROM orders WHERE gateway_ref=$1 FOR UPDATE`, ref).
			Scan(&o.ID, &o.InvitationID, &o.Type, &o.PackageCode, &o.AmountIDR, &o.Status, &o.Gateway, &o.PaidAt, &o.CreatedAt, &o.NeedsApproval)
		if db.IsNoRows(err) {
			return httpx.ErrNotFound
		}
		if err != nil {
			return err
		}
		switch o.Status {
		case "paid", "review":
			return nil
		case "pending":
		case "cancelled":
			need, err := invitationNeeds(ctx, tx, o.InvitationID, o.Type)
			if err != nil {
				return err
			}
			if !need {
				return httpx.NewError(http.StatusConflict, "LATE_PAYMENT", "Pembayaran masuk untuk order yang sudah dibatalkan; perlu refund manual")
			}
			if _, err := tx.Exec(ctx, `UPDATE orders SET status='cancelled' WHERE invitation_id=$1 AND status='pending' AND id<>$2`, o.InvitationID, o.ID); err != nil {
				return err
			}
		default: // refunded, rejected
			return httpx.NewError(http.StatusConflict, "ORDER_NOT_PENDING", "Order sudah tidak aktif, buat order baru")
		}
		if o.NeedsApproval {
			applied = true
			return tx.QueryRow(ctx, `UPDATE orders SET status='review' WHERE id=$1 RETURNING status`, o.ID).Scan(&o.Status)
		}
		applied = true
		return applyPaid(ctx, tx, &o)
	})
	if err != nil {
		return nil, err
	}
	if applied {
		meta := map[string]any{"type": o.Type, "amount": o.AmountIDR, "package": o.PackageCode, "invitation": o.InvitationID, "gateway": o.Gateway}
		if o.Status == "review" {
			meta["awaiting_approval"] = true
		}
		audit.Log(ctx, s.db, r, nil, audit.OrderPaid, "order:"+o.ID.String(), meta)
	}
	return &o, nil
}

// invitationNeeds: would this order type still change the invitation (not paid yet / still basic)?
func invitationNeeds(ctx context.Context, tx pgx.Tx, invID uuid.UUID, typ string) (bool, error) {
	var need bool
	err := tx.QueryRow(ctx, `SELECT CASE WHEN $2='new' THEN paid_at IS NULL ELSE paid_at IS NOT NULL AND package_code='basic' END
		FROM invitations WHERE id=$1 FOR UPDATE`, invID, typ).Scan(&need)
	return need, err
}

// applyPaid marks the (locked) order paid and gives the invitation its package.
func applyPaid(ctx context.Context, tx pgx.Tx, o *Order) error {
	if err := tx.QueryRow(ctx, `UPDATE orders SET status='paid', paid_at=now() WHERE id=$1 RETURNING status, paid_at`, o.ID).Scan(&o.Status, &o.PaidAt); err != nil {
		return err
	}
	var err error
	switch o.Type {
	case "new":
		_, err = tx.Exec(ctx, `UPDATE invitations SET package_code=$2, paid_at=now(), updated_at=now() WHERE id=$1`, o.InvitationID, o.PackageCode)
	case "upgrade":
		_, err = tx.Exec(ctx, `UPDATE invitations SET package_code='premium', updated_at=now() WHERE id=$1`, o.InvitationID)
	}
	return err
}

// Review lets an admin approve (apply the package) or reject a test payment waiting in "review".
func (s *Service) Review(ctx context.Context, r *http.Request, admin, oid uuid.UUID, approve bool) (*Order, error) {
	var o Order
	err := s.db.WithTx(ctx, func(tx pgx.Tx) error {
		err := tx.QueryRow(ctx, `SELECT id, invitation_id, type, package_code, amount_idr, status, gateway, created_at
			FROM orders WHERE id=$1 FOR UPDATE`, oid).
			Scan(&o.ID, &o.InvitationID, &o.Type, &o.PackageCode, &o.AmountIDR, &o.Status, &o.Gateway, &o.CreatedAt)
		if db.IsNoRows(err) {
			return httpx.ErrNotFound
		}
		if err != nil {
			return err
		}
		if o.Status != "review" {
			return httpx.NewError(http.StatusConflict, "NOT_IN_REVIEW", "Order ini tidak sedang menunggu persetujuan")
		}
		if _, err := tx.Exec(ctx, `UPDATE orders SET reviewed_by=$2, reviewed_at=now() WHERE id=$1`, o.ID, admin); err != nil {
			return err
		}
		if !approve {
			return tx.QueryRow(ctx, `UPDATE orders SET status='rejected' WHERE id=$1 RETURNING status`, o.ID).Scan(&o.Status)
		}
		need, err := invitationNeeds(ctx, tx, o.InvitationID, o.Type)
		if err != nil {
			return err
		}
		if !need {
			return httpx.NewError(http.StatusConflict, "NOT_APPLICABLE", "Undangan ini sudah tidak membutuhkan order ini (sudah lunas/Premium). Tolak saja.")
		}
		return applyPaid(ctx, tx, &o)
	})
	if err != nil {
		return nil, err
	}
	action := audit.OrderRejected
	if approve {
		action = audit.OrderApproved
	}
	audit.Log(ctx, s.db, r, &admin, action, "order:"+o.ID.String(), map[string]any{"type": o.Type, "amount": o.AmountIDR, "package": o.PackageCode, "invitation": o.InvitationID, "gateway": o.Gateway})
	return &o, nil
}

func (s *Service) List(ctx context.Context, owner, invID uuid.UUID) ([]Order, error) {
	rows, err := s.db.Query(ctx, `SELECT o.id, o.invitation_id, o.type, o.package_code, o.amount_idr, o.status, o.gateway, o.paid_at, o.expires_at, o.created_at,
		CASE WHEN o.status='pending' THEN o.instructions END, o.needs_approval
		FROM orders o JOIN invitations i ON i.id=o.invitation_id WHERE o.invitation_id=$1 AND i.owner_id=$2 ORDER BY o.created_at DESC`, invID, owner)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Order{}
	for rows.Next() {
		var o Order
		if err := rows.Scan(&o.ID, &o.InvitationID, &o.Type, &o.PackageCode, &o.AmountIDR, &o.Status, &o.Gateway, &o.PaidAt, &o.ExpiresAt, &o.CreatedAt, &o.Instructions, &o.NeedsApproval); err != nil {
			return nil, err
		}
		out = append(out, o)
	}
	return out, rows.Err()
}

// ConfirmDoitPaid applies a doit.id payment to its order only after checking, against the payment we
// fetched ourselves with our API key, that it belongs to this order and environment, is paid, and is for
// exactly the order's amount. Every path that marks a doit order paid goes through here.
func (s *Service) ConfirmDoitPaid(ctx context.Context, r *http.Request, gw string, pay *DoitPayment) (string, error) {
	var oid uuid.UUID
	var amount int
	err := s.db.QueryRow(ctx, `SELECT id, amount_idr FROM orders WHERE gateway_ref=$1 AND gateway=$2`, pay.ID, gw).Scan(&oid, &amount)
	if db.IsNoRows(err) {
		return "pembayaran tidak dikenal, diabaikan", nil
	}
	if err != nil {
		return "", err
	}
	switch {
	case pay.Status != "paid":
		return "status di doit.id: " + pay.Status + ", tidak diproses", nil
	case pay.Reference != "IKT-"+oid.String():
		slog.Warn("doit: reference mismatch", "order", oid, "payment", pay.ID)
		return "referensi tidak cocok dengan order, tidak diproses", nil
	case pay.Amount != amount:
		slog.Warn("doit: amount mismatch", "order", oid, "payment", pay.ID, "paid", pay.Amount, "want", amount)
		return "jumlah tidak cocok (" + strconv.Itoa(pay.Amount) + " ≠ " + strconv.Itoa(amount) + "), tidak diproses", nil
	}
	o, err := s.MarkPaid(ctx, r, pay.ID)
	if err != nil {
		var he *httpx.Error
		if errors.As(err, &he) && (he.Code == "LATE_PAYMENT" || he.Code == "ORDER_NOT_PENDING") {
			slog.Warn("doit: paid for inactive order, refund needed", "order", oid, "payment", pay.ID)
			return "bayar telat untuk order yang sudah tidak aktif: perlu refund manual", nil
		}
		return "", err
	}
	if o.Status == "review" {
		return "dibayar, menunggu persetujuan admin", nil
	}
	return "order lunas", nil
}
