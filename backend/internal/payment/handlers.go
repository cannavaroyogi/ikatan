package payment

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	qrcode "github.com/skip2/go-qrcode"

	"ikatan.live/backend/internal/auth"
	"ikatan.live/backend/internal/invitation"
	"ikatan.live/backend/internal/platform/audit"
	"ikatan.live/backend/internal/platform/db"
	"ikatan.live/backend/internal/platform/httpx"
	"ikatan.live/backend/internal/platform/ratelimit"
)

type Handler struct {
	svc *Service
	db  *db.DB
	rl  *ratelimit.Limiter
}

func NewHandler(s *Service, d *db.DB, rl *ratelimit.Limiter) *Handler {
	return &Handler{svc: s, db: d, rl: rl}
}

func (h *Handler) InvitationRoutes(r chi.Router) {
	r.Get("/", httpx.Handler(h.list))
	r.Post("/", httpx.Handler(h.create))
	r.Get("/{oid}/qris", httpx.Handler(h.qris))
}

func (h *Handler) list(w http.ResponseWriter, r *http.Request) error {
	id, err := invitation.ParseID(r, "id")
	if err != nil {
		return err
	}
	list, err := h.svc.List(r.Context(), auth.UserFrom(r.Context()).ID, id)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"orders": list})
	return nil
}

func (h *Handler) create(w http.ResponseWriter, r *http.Request) error {
	id, err := invitation.ParseID(r, "id")
	if err != nil {
		return err
	}
	var in struct {
		Type    string `json:"type"`
		Package string `json:"package"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	u := auth.UserFrom(r.Context())
	// Each order creates a bill at doit.id (120 calls/min for the whole key): keep one account,
	// or many, from using up the gateway quota and spamming bills.
	for _, k := range []struct {
		key  string
		rule ratelimit.Rule
	}{
		{"order:m:" + u.ID.String(), ratelimit.Rule{Burst: 5, Per: time.Minute}},
		{"order:h:" + u.ID.String(), ratelimit.Rule{Burst: 30, Per: time.Hour}},
		{"order:all", ratelimit.Rule{Burst: 60, Per: time.Minute}},
	} {
		ok, err := h.rl.Allow(r.Context(), k.key, k.rule)
		if err != nil {
			return err // fail closed: no limiter, no new bills
		}
		if !ok {
			return httpx.ErrRateLimited
		}
	}
	o, err := h.svc.CreateOrder(r.Context(), u.ID, id, u.IsAdmin, in.Type, in.Package)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusCreated, map[string]any{"order": o})
	return nil
}

// qris: GET /v1/invitations/{id}/orders/{oid}/qris — current QR (regenerated when the ~10-minute dynamic QR
// lapsed) plus the gateway status. Marks the order paid if the gateway says so (covers a missed webhook).
func (h *Handler) qris(w http.ResponseWriter, r *http.Request) error {
	invID, err := invitation.ParseID(r, "id")
	if err != nil {
		return err
	}
	oid, err := invitation.ParseID(r, "oid")
	if err != nil {
		return err
	}
	u := auth.UserFrom(r.Context())
	if ok, err := h.rl.Allow(r.Context(), "qris:"+u.ID.String(), ratelimit.Rule{Burst: 15, Per: time.Minute}); err != nil || !ok {
		return httpx.ErrRateLimited
	}
	var gw, ref, status string
	err = h.db.QueryRow(r.Context(), `SELECT o.gateway, o.gateway_ref, o.status FROM orders o JOIN invitations i ON i.id=o.invitation_id
		WHERE o.id=$1 AND o.invitation_id=$2 AND i.owner_id=$3`, oid, invID, u.ID).Scan(&gw, &ref, &status)
	if db.IsNoRows(err) {
		return httpx.ErrNotFound
	}
	if err != nil {
		return err
	}
	if status != "pending" {
		httpx.JSON(w, http.StatusOK, map[string]any{"status": status})
		return nil
	}
	p, ok := h.svc.providerFor(gw)
	dp, isDoit := p.(DoitProvider)
	if !ok || !isDoit {
		return httpx.ErrNotFound
	}
	pay, err := dp.Client.GetPayment(r.Context(), ref)
	if err != nil {
		slog.Warn("doit get payment", "err", err)
		return gatewayErr(err)
	}
	switch pay.Status {
	case "paid":
		result, err := h.svc.ConfirmDoitPaid(r.Context(), r, gw, pay)
		if err != nil {
			return err
		}
		var now string
		if err := h.db.QueryRow(r.Context(), `SELECT status FROM orders WHERE id=$1`, oid).Scan(&now); err != nil {
			return err
		}
		out := map[string]any{"status": now}
		if now != "paid" && now != "review" {
			out["message"] = "Pembayaran terdeteksi tetapi perlu dicek admin (" + result + ")."
		}
		httpx.JSON(w, http.StatusOK, out)
		return nil
	case "expired", "failed":
		if _, err := h.db.Exec(r.Context(), `UPDATE orders SET status='cancelled' WHERE id=$1 AND status='pending'`, oid); err != nil {
			return err
		}
		httpx.JSON(w, http.StatusOK, map[string]any{"status": "cancelled", "reason": pay.Status})
		return nil
	}
	if pay.QRContent == nil || *pay.QRContent == "" {
		np, err := dp.Client.RegenerateQR(r.Context(), ref, "regen-"+ref+"-"+strconv.FormatInt(time.Now().Unix()/45, 10))
		var de *DoitError
		if errors.As(err, &de) && de.Status == http.StatusConflict {
			httpx.JSON(w, http.StatusOK, map[string]any{"status": "pending", "retry_in": 3, "hosted_url": pay.HostedURL})
			return nil
		}
		if err != nil {
			slog.Warn("doit regenerate qr", "err", err)
			return gatewayErr(err)
		}
		pay = np
	}
	out := map[string]any{"status": "pending", "hosted_url": pay.HostedURL, "expires_at": pay.ExpiresAt, "environment": dp.Env}
	if pay.QRContent != nil && *pay.QRContent != "" {
		png, err := qrcode.Encode(*pay.QRContent, qrcode.Medium, 360)
		if err != nil {
			return err
		}
		out["qr_png"] = "data:image/png;base64," + base64.StdEncoding.EncodeToString(png)
	} else {
		out["retry_in"] = 3
	}
	httpx.JSON(w, http.StatusOK, out)
	return nil
}

// DevMarkPaid: POST /v1/dev/orders/{id}/mark-paid — only registered when APP_ENV=development && PAYMENT_PROVIDER=mock.
func (h *Handler) DevMarkPaid(w http.ResponseWriter, r *http.Request) error {
	oid, err := invitation.ParseID(r, "id")
	if err != nil {
		return err
	}
	u := auth.UserFrom(r.Context())
	// Simulated payment: only while the admin has the site in mock mode, only for a still-pending order
	// (no "late payment" revival of old cancelled orders), and not for non-admins while test modes are
	// admin-only. A non-admin's order created under "approval" lands in review, not paid.
	mode, access, err := h.svc.settings(r.Context())
	if err != nil {
		return err
	}
	if mode != "mock" {
		return httpx.ErrNotFound
	}
	if access == AccessAdmins && !u.IsAdmin {
		return errTesting
	}
	var ref, status string
	err = h.db.QueryRow(r.Context(), `SELECT o.gateway_ref, o.status FROM orders o JOIN invitations i ON i.id=o.invitation_id
		WHERE o.id=$1 AND i.owner_id=$2 AND o.gateway='mock'`, oid, u.ID).Scan(&ref, &status)
	if db.IsNoRows(err) {
		return httpx.ErrNotFound
	}
	if err != nil {
		return err
	}
	if status != "pending" && status != "paid" { // paid: idempotent no-op below
		return httpx.NewError(http.StatusConflict, "ORDER_NOT_PENDING", "Order sudah tidak aktif, buat order baru")
	}
	o, err := h.svc.MarkPaid(r.Context(), r, ref)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"order": o})
	return nil
}

// ---------------- webhooks ----------------

// Webhook: POST /v1/webhooks/payment/{gateway}. Only doit.id is wired.
func (h *Handler) Webhook(w http.ResponseWriter, r *http.Request) error {
	if chi.URLParam(r, "gateway") != "doit" {
		return httpx.ErrNotFound
	}
	return h.doitWebhook(w, r)
}

type doitEvent struct {
	ID   string `json:"id"`
	Type string `json:"type"`
	Data struct {
		ID            string `json:"id"`
		Status        string `json:"status"`
		Amount        int    `json:"amount"`
		Reference     string `json:"reference"`
		PaymentStatus string `json:"payment_status"`
	} `json:"data"`
}

// doitWebhook verifies PayBridge-Signature against the sandbox and production signing secrets.
// Until a signing secret is installed, only the registration ping (webhook.test) is acknowledged:
// doit.id tests the URL the moment it is saved, before we can know the secret.
func (h *Handler) doitWebhook(w http.ResponseWriter, r *http.Request) error {
	body, err := io.ReadAll(io.LimitReader(r.Body, 512<<10))
	if err != nil {
		return httpx.ErrBadJSON
	}
	var ev doitEvent
	_ = json.Unmarshal(body, &ev)
	sig := r.Header.Get("PayBridge-Signature")
	env, anySecret := "", false
	for _, e := range []string{"sandbox", "production"} {
		sec := h.svc.cfg.Doit[e].WebhookSecret
		if sec == "" {
			continue
		}
		anySecret = true
		if env == "" && VerifyDoitSignature(sig, body, sec) == nil {
			env = e
		}
	}
	if env == "" {
		if !anySecret && ev.Type == "webhook.test" {
			h.logEvent(r.Context(), ev, "", false, "uji webhook diterima (signing secret belum dipasang)")
			httpx.JSON(w, http.StatusOK, map[string]any{"ok": true})
			return nil
		}
		h.logEvent(r.Context(), ev, "", false, "ditolak: signature tidak valid")
		return httpx.NewError(http.StatusUnauthorized, "INVALID_SIGNATURE", "Signature tidak valid")
	}
	result, err := h.handleDoitEvent(r, env, ev)
	if err != nil {
		h.logEvent(r.Context(), ev, env, true, "gagal: "+err.Error())
		return err // non-2xx → doit.id retries
	}
	h.logEvent(r.Context(), ev, env, true, result)
	httpx.JSON(w, http.StatusOK, map[string]any{"ok": true})
	return nil
}

func gatewayName(env string) string {
	if env == "production" {
		return "doit"
	}
	return "doit_sandbox"
}

func (h *Handler) handleDoitEvent(r *http.Request, env string, ev doitEvent) (string, error) {
	ctx := r.Context()
	gw := gatewayName(env)
	switch ev.Type {
	case "webhook.test":
		return "uji webhook OK", nil
	case "payment.paid":
		if ev.Data.ID == "" {
			return "event tanpa id pembayaran, diabaikan", nil
		}
		// The event body is only a hint: re-read the payment with our own API key and trust that.
		dp, ok := h.svc.doit(env)
		if !ok {
			return "", errors.New("API key " + env + " tidak terpasang; event akan dikirim ulang oleh doit.id")
		}
		pay, err := dp.Client.GetPayment(ctx, ev.Data.ID)
		if err != nil {
			return "", err
		}
		if pay.ID != ev.Data.ID {
			return "id pembayaran dari doit.id tidak cocok, tidak diproses", nil
		}
		return h.svc.ConfirmDoitPaid(ctx, r, gw, pay)
	case "payment.expired":
		tag, err := h.db.Exec(ctx, `UPDATE orders SET status='cancelled' WHERE gateway_ref=$1 AND gateway=$2 AND status='pending'`, ev.Data.ID, gw)
		if err != nil {
			return "", err
		}
		if tag.RowsAffected() > 0 {
			return "order dibatalkan (kedaluwarsa)", nil
		}
		return "kedaluwarsa, tidak ada order tertunda", nil
	case "refund.succeeded", "refund.failed":
		return ev.Type + " (status pembayaran: " + ev.Data.PaymentStatus + "), cek manual", nil
	}
	return "diabaikan", nil
}

func (h *Handler) logEvent(ctx context.Context, ev doitEvent, env string, ok bool, result string) {
	if len(result) > 300 {
		result = result[:300]
	}
	_, err := h.db.Exec(ctx, `INSERT INTO payment_webhook_events (gateway, event_id, type, environment, signature_ok, payment_ref, result)
		VALUES ('doit', $1, $2, $3, $4, $5, $6)
		ON CONFLICT (gateway, event_id) WHERE signature_ok AND event_id <> '' DO UPDATE SET result = EXCLUDED.result, received_at = now()`,
		trim(ev.ID, 100), trim(ev.Type, 60), env, ok, trim(ev.Data.ID, 100), result)
	if err != nil {
		slog.Warn("log webhook event", "err", err)
	}
}

func trim(s string, n int) string {
	if len(s) > n {
		return s[:n]
	}
	return s
}

// ---------------- admin ----------------

func (h *Handler) AdminRoutes(r chi.Router) {
	r.Get("/settings", httpx.Handler(h.adminSettings))
	r.Put("/settings", httpx.Handler(h.adminSetMode))
	r.Post("/test", httpx.Handler(h.adminTest))
	r.Get("/events", httpx.Handler(h.adminEvents))
	r.Post("/orders/{oid}/approve", httpx.Handler(h.adminReview(true)))
	r.Post("/orders/{oid}/reject", httpx.Handler(h.adminReview(false)))
}

func (h *Handler) adminReview(approve bool) func(http.ResponseWriter, *http.Request) error {
	return func(w http.ResponseWriter, r *http.Request) error {
		oid, err := invitation.ParseID(r, "oid")
		if err != nil {
			return err
		}
		o, err := h.svc.Review(r.Context(), r, auth.UserFrom(r.Context()).ID, oid, approve)
		if err != nil {
			return err
		}
		httpx.JSON(w, http.StatusOK, map[string]any{"order": o})
		return nil
	}
}

type envStatus struct {
	APIKey        bool `json:"api_key"`
	KeyPrefixOK   bool `json:"key_prefix_ok"`
	WebhookSecret bool `json:"webhook_secret"`
	Available     bool `json:"available"`
}

func (h *Handler) envStatus(env string) envStatus {
	k := h.svc.cfg.Doit[env]
	prefix := "pb_test_"
	if env == "production" {
		prefix = "pb_live_"
	}
	st := envStatus{APIKey: k.APIKey != "", KeyPrefixOK: strings.HasPrefix(k.APIKey, prefix), WebhookSecret: k.WebhookSecret != ""}
	st.Available = st.APIKey && st.KeyPrefixOK && (env == "sandbox" || st.WebhookSecret)
	return st
}

func (h *Handler) adminSettings(w http.ResponseWriter, r *http.Request) error {
	var mode string
	var at time.Time
	var by *string
	var access string
	var inReview int
	err := h.db.QueryRow(r.Context(), `SELECT s.mode, s.test_access, s.updated_at, u.email, (SELECT count(*) FROM orders WHERE status='review')
		FROM payment_settings s LEFT JOIN users u ON u.id=s.updated_by`).Scan(&mode, &access, &at, &by, &inReview)
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"mode": mode, "test_access": access, "in_review": inReview, "updated_at": at, "updated_by": by,
		"webhook_url": h.svc.cfg.BaseURL + "/v1/webhooks/payment/doit",
		"mock":        map[string]bool{"available": h.svc.cfg.MockPaymentEnabled()},
		"sandbox":     h.envStatus("sandbox"),
		"production":  h.envStatus("production"),
	})
	return nil
}

func (h *Handler) adminSetMode(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		Mode       string `json:"mode"`
		TestAccess string `json:"test_access"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	if in.Mode == "" && in.TestAccess != "" {
		switch in.TestAccess {
		case AccessAdmins, AccessApproval, AccessOpen:
		default:
			return httpx.Validation(map[string]string{"test_access": "admins, approval atau open"})
		}
		u := auth.UserFrom(r.Context())
		var prev string
		if err := h.db.QueryRow(r.Context(), `SELECT test_access FROM payment_settings`).Scan(&prev); err != nil {
			return err
		}
		if _, err := h.db.Exec(r.Context(), `UPDATE payment_settings SET test_access=$1, updated_by=$2, updated_at=now()`, in.TestAccess, u.ID); err != nil {
			return err
		}
		audit.Log(r.Context(), h.db, r, &u.ID, audit.AdminPayment, "payment_settings", map[string]any{"test_access_from": prev, "test_access": in.TestAccess})
		return h.adminSettings(w, r)
	}
	switch in.Mode {
	case "mock":
		if !h.svc.cfg.MockPaymentEnabled() {
			return httpx.NewError(http.StatusConflict, "MODE_UNAVAILABLE", "Mode simulasi hanya tersedia di APP_ENV=development")
		}
	case "sandbox", "production":
		st := h.envStatus(in.Mode)
		if !st.Available {
			msg := "API key " + in.Mode + " belum dipasang atau formatnya salah"
			if st.APIKey && st.KeyPrefixOK && !st.WebhookSecret {
				msg = "Signing secret webhook production belum dipasang"
			}
			return httpx.NewError(http.StatusConflict, "MODE_UNAVAILABLE", msg)
		}
	default:
		return httpx.Validation(map[string]string{"mode": "mock, sandbox atau production"})
	}
	u := auth.UserFrom(r.Context())
	var prev string
	if err := h.db.QueryRow(r.Context(), `SELECT mode FROM payment_settings`).Scan(&prev); err != nil {
		return err
	}
	if _, err := h.db.Exec(r.Context(), `UPDATE payment_settings SET mode=$1, updated_by=$2, updated_at=now()`, in.Mode, u.ID); err != nil {
		return err
	}
	audit.Log(r.Context(), h.db, r, &u.ID, audit.AdminPayment, "payment_settings", map[string]any{"from": prev, "to": in.Mode})
	return h.adminSettings(w, r)
}

// adminTest checks that an environment's API key is accepted (lists one payment).
func (h *Handler) adminTest(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		Env string `json:"env"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	dp, ok := h.svc.doit(in.Env)
	if !ok {
		return httpx.NewError(http.StatusConflict, "MODE_UNAVAILABLE", "API key "+in.Env+" belum dipasang")
	}
	err := dp.Client.do(r.Context(), http.MethodGet, "/v1/payments?limit=1", "", nil, nil)
	if err != nil {
		var de *DoitError
		msg := "Tidak bisa menghubungi doit.id"
		if errors.As(err, &de) {
			msg = "doit.id menjawab " + strconv.Itoa(de.Status) + " " + de.Code + " " + de.Msg
		}
		httpx.JSON(w, http.StatusOK, map[string]any{"ok": false, "message": strings.TrimSpace(msg)})
		return nil
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"ok": true, "message": "API key diterima doit.id"})
	return nil
}

type webhookEvent struct {
	ID          int64     `json:"id"`
	EventID     string    `json:"event_id"`
	Type        string    `json:"type"`
	Environment string    `json:"environment"`
	SignatureOK bool      `json:"signature_ok"`
	PaymentRef  string    `json:"payment_ref"`
	Result      string    `json:"result"`
	ReceivedAt  time.Time `json:"received_at"`
}

func (h *Handler) adminEvents(w http.ResponseWriter, r *http.Request) error {
	rows, err := h.db.Query(r.Context(), `SELECT id, event_id, type, environment, signature_ok, payment_ref, result, received_at
		FROM payment_webhook_events ORDER BY received_at DESC LIMIT 50`)
	if err != nil {
		return err
	}
	defer rows.Close()
	out := []webhookEvent{}
	for rows.Next() {
		var e webhookEvent
		if err := rows.Scan(&e.ID, &e.EventID, &e.Type, &e.Environment, &e.SignatureOK, &e.PaymentRef, &e.Result, &e.ReceivedAt); err != nil {
			return err
		}
		out = append(out, e)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"events": out})
	return rows.Err()
}
