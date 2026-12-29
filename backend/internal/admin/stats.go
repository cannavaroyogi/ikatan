package admin

import (
	"context"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5"

	"ikatan.live/backend/internal/orderform"
	"ikatan.live/backend/internal/platform/httpx"
)

// Overview powers the admin "Ringkasan" tab. Day/month boundaries use WIB.
type Overview struct {
	// legacy flat keys (kept for older clients)
	Users       int `json:"users"`
	Invitations int `json:"invitations"`
	Active      int `json:"active"`
	PaidOrders  int `json:"paid_orders"`
	RevenueIDR  int `json:"revenue_idr"`

	Revenue struct {
		Today       int     `json:"today"`
		ThisMonth   int     `json:"this_month"`
		LastMonth   int     `json:"last_month"`
		Last30      int     `json:"last_30"`
		Prev30      int     `json:"prev_30"`
		Orders30    int     `json:"orders_30"`
		AvgOrder    int     `json:"avg_order"`
		Pending     int     `json:"pending"`
		PendingIDR  int     `json:"pending_idr"`
		Refunded    int     `json:"refunded"`
		RefundedIDR int     `json:"refunded_idr"`
		Conversion  float64 `json:"conversion"` // paid invitations / all invitations
		PaidInvites int     `json:"paid_invitations"`
	} `json:"revenue"`
	Daily    []Daily     `json:"daily"`
	Channels []Breakdown `json:"channels"`
	Packages []Breakdown `json:"packages"`
	Types    []Breakdown `json:"types"`
	People   struct {
		Total  int `json:"total"`
		New7   int `json:"new_7"`
		New30  int `json:"new_30"`
		Admins int `json:"admins"`
	} `json:"people"`
	Invites struct {
		Draft   int `json:"draft"`
		Active  int `json:"active"`
		Expired int `json:"expired"`
		New7    int `json:"new_7"`
		Private int `json:"private"`
	} `json:"invites"`
	Forms struct {
		Open      int `json:"open"`
		Locked    int `json:"locked"`
		Submitted int `json:"submitted"`
		Cancelled int `json:"cancelled"`
		Submit7   int `json:"submitted_7"`
	} `json:"forms"`
	Engagement struct {
		Guests     int   `json:"guests"`
		GuestsSent int   `json:"guests_sent"`
		RSVPs      int   `json:"rsvps"`
		Attending  int   `json:"attending"`
		Pax        int   `json:"pax"`
		Wishes     int   `json:"wishes"`
		Photos     int   `json:"photos"`
		Music      int   `json:"music"`
		Storage    int64 `json:"storage_bytes"`
	} `json:"engagement"`
	Attention struct {
		ReportedWishes int `json:"reported_wishes"`
		StaleForms     int `json:"stale_forms"` // open > 3 days
		LockedForms    int `json:"locked_forms"`
		PaidUnpub      int `json:"paid_unpublished"` // paid but never published
		StalePending   int `json:"stale_pending"`    // pending orders > 1 hour
		InReview       int `json:"in_review"`        // test payments waiting for admin approval
		SitesReview    int `json:"sites_review"`     // "Desain Sendiri · HTML" uploads waiting for an admin
		MediaStuck     int `json:"media_stuck"`      // pending/processing > 15 min
		MediaRejected7 int `json:"media_rejected_7"`
		Expiring7      int `json:"expiring_7"`
	} `json:"attention"`
	TopTemplates []TopTemplate `json:"top_templates"`
	Upcoming     []Upcoming    `json:"upcoming"`
	Recent       []RecentOrder `json:"recent_orders"`
}

type Daily struct {
	Day     string `json:"day"`
	Revenue int    `json:"revenue"`
	Orders  int    `json:"orders"`
}
type Breakdown struct {
	Key     string `json:"key"`
	Orders  int    `json:"orders"`
	Revenue int    `json:"revenue"`
}
type TopTemplate struct {
	Slug       string `json:"slug"`
	Name       string `json:"name"`
	Tier       string `json:"tier"`
	Collection string `json:"collection"`
	Total      int    `json:"total"`
	Paid       int    `json:"paid"`
}
type Upcoming struct {
	ID       string `json:"id"`
	Slug     string `json:"slug"`
	Date     string `json:"date"`
	Status   string `json:"status"`
	Couple   string `json:"couple"`
	Template string `json:"template"`
	RSVPs    int    `json:"rsvps"`
}
type RecentOrder struct {
	Slug      string    `json:"invitation_slug"`
	Package   string    `json:"package"`
	Type      string    `json:"type"`
	Amount    int       `json:"amount_idr"`
	Status    string    `json:"status"`
	Gateway   string    `json:"gateway"`
	CreatedAt time.Time `json:"created_at"`
}

const wib = `'Asia/Jakarta'`

// liveOrders excludes doit.id sandbox test payments from revenue figures.
const liveOrders = `(SELECT * FROM orders WHERE gateway <> 'doit_sandbox')`

func (h *Handler) stats(w http.ResponseWriter, r *http.Request) error {
	o, err := h.overview(r.Context())
	if err != nil {
		return err
	}
	httpx.JSON(w, http.StatusOK, o)
	return nil
}

func (h *Handler) overview(ctx context.Context) (*Overview, error) {
	o := &Overview{Daily: []Daily{}, Channels: []Breakdown{}, Packages: []Breakdown{}, Types: []Breakdown{},
		TopTemplates: []TopTemplate{}, Upcoming: []Upcoming{}, Recent: []RecentOrder{}}
	rv := &o.Revenue
	// local "today" midnight in WIB as timestamptz
	const today = `(date_trunc('day', now() AT TIME ZONE ` + wib + `) AT TIME ZONE ` + wib + `)`
	const month = `(date_trunc('month', now() AT TIME ZONE ` + wib + `) AT TIME ZONE ` + wib + `)`
	err := h.db.QueryRow(ctx, `SELECT
		count(*) FILTER (WHERE status='paid'),
		COALESCE(sum(amount_idr) FILTER (WHERE status='paid'),0),
		COALESCE(sum(amount_idr) FILTER (WHERE status='paid' AND paid_at >= `+today+`),0),
		COALESCE(sum(amount_idr) FILTER (WHERE status='paid' AND paid_at >= `+month+`),0),
		COALESCE(sum(amount_idr) FILTER (WHERE status='paid' AND paid_at >= `+month+` - interval '1 month' AND paid_at < `+month+`),0),
		COALESCE(sum(amount_idr) FILTER (WHERE status='paid' AND paid_at >= now() - interval '30 days'),0),
		COALESCE(sum(amount_idr) FILTER (WHERE status='paid' AND paid_at >= now() - interval '60 days' AND paid_at < now() - interval '30 days'),0),
		count(*) FILTER (WHERE status='paid' AND paid_at >= now() - interval '30 days'),
		count(*) FILTER (WHERE status='pending'),
		COALESCE(sum(amount_idr) FILTER (WHERE status='pending'),0),
		count(*) FILTER (WHERE status='refunded'),
		COALESCE(sum(amount_idr) FILTER (WHERE status='refunded'),0),
		count(*) FILTER (WHERE status='pending' AND created_at < now() - interval '1 hour')
		FROM `+liveOrders+` orders`).Scan(&o.PaidOrders, &o.RevenueIDR, &rv.Today, &rv.ThisMonth, &rv.LastMonth, &rv.Last30, &rv.Prev30,
		&rv.Orders30, &rv.Pending, &rv.PendingIDR, &rv.Refunded, &rv.RefundedIDR, &o.Attention.StalePending)
	if err == nil {
		err = h.db.QueryRow(ctx, `SELECT (SELECT count(*) FROM orders WHERE status='review'),
			(SELECT count(*) FROM media WHERE kind='site' AND status='ready' AND review='pending')`).Scan(&o.Attention.InReview, &o.Attention.SitesReview)
	}
	if err != nil {
		return nil, err
	}
	if o.PaidOrders > 0 {
		rv.AvgOrder = o.RevenueIDR / o.PaidOrders
	}

	p, iv, f, e, a := &o.People, &o.Invites, &o.Forms, &o.Engagement, &o.Attention
	err = h.db.QueryRow(ctx, `SELECT
		(SELECT count(*) FROM users),
		(SELECT count(*) FROM users WHERE created_at >= now() - interval '7 days'),
		(SELECT count(*) FROM users WHERE created_at >= now() - interval '30 days'),
		(SELECT count(*) FROM invitations WHERE status='draft'),
		(SELECT count(*) FROM invitations WHERE status='active'),
		(SELECT count(*) FROM invitations WHERE status='expired'),
		(SELECT count(*) FROM invitations WHERE created_at >= now() - interval '7 days'),
		(SELECT count(*) FROM invitations WHERE is_private),
		(SELECT count(*) FROM invitations WHERE paid_at IS NOT NULL),
		(SELECT count(*) FROM invitations WHERE paid_at IS NOT NULL AND published_version = 0),
		(SELECT count(*) FROM invitations WHERE status='active' AND expires_at BETWEEN now() AND now() + interval '7 days'),
		(SELECT count(*) FROM order_forms WHERE status='open' AND failed_attempts < $1),
		(SELECT count(*) FROM order_forms WHERE status='open' AND failed_attempts >= $1),
		(SELECT count(*) FROM order_forms WHERE status='submitted'),
		(SELECT count(*) FROM order_forms WHERE status='cancelled'),
		(SELECT count(*) FROM order_forms WHERE status='submitted' AND submitted_at >= now() - interval '7 days'),
		(SELECT count(*) FROM order_forms WHERE status='open' AND failed_attempts < $1 AND created_at < now() - interval '3 days'),
		(SELECT count(*) FROM guests),
		(SELECT count(*) FROM guests WHERE sent_at IS NOT NULL),
		(SELECT count(*) FROM rsvps),
		(SELECT count(*) FROM rsvps WHERE attending),
		(SELECT COALESCE(sum(pax),0) FROM rsvps WHERE attending),
		(SELECT count(*) FROM wishes),
		(SELECT count(*) FROM wishes WHERE reported_count > 0 AND NOT is_hidden),
		(SELECT count(*) FROM media WHERE kind='photo' AND status='ready'),
		(SELECT count(*) FROM media WHERE kind='music' AND status='ready'),
		(SELECT COALESCE(sum(size_bytes),0) FROM media WHERE status <> 'rejected'),
		(SELECT count(*) FROM media WHERE status IN ('pending','processing') AND created_at < now() - interval '15 minutes'),
		(SELECT count(*) FROM media WHERE status='rejected' AND created_at >= now() - interval '7 days')`, orderform.MaxFailedCodes).
		Scan(&p.Total, &p.New7, &p.New30, &iv.Draft, &iv.Active, &iv.Expired, &iv.New7, &iv.Private, &rv.PaidInvites, &a.PaidUnpub, &a.Expiring7,
			&f.Open, &f.Locked, &f.Submitted, &f.Cancelled, &f.Submit7, &a.StaleForms,
			&e.Guests, &e.GuestsSent, &e.RSVPs, &e.Attending, &e.Pax, &e.Wishes, &a.ReportedWishes, &e.Photos, &e.Music, &e.Storage,
			&a.MediaStuck, &a.MediaRejected7)
	if err != nil {
		return nil, err
	}
	a.LockedForms = f.Locked
	o.Users = p.Total
	o.Invitations = iv.Draft + iv.Active + iv.Expired
	o.Active = iv.Active
	if o.Invitations > 0 {
		rv.Conversion = float64(rv.PaidInvites) / float64(o.Invitations)
	}

	// last 30 WIB days, zero-filled
	rows, err := h.db.Query(ctx, `SELECT to_char(d, 'YYYY-MM-DD'), COALESCE(sum(o.amount_idr),0), count(o.id)
		FROM generate_series((now() AT TIME ZONE `+wib+`)::date - 29, (now() AT TIME ZONE `+wib+`)::date, interval '1 day') d
		LEFT JOIN `+liveOrders+` o ON o.status='paid' AND (o.paid_at AT TIME ZONE `+wib+`)::date = d::date
		GROUP BY d ORDER BY d`)
	if err != nil {
		return nil, err
	}
	if o.Daily, err = pgx.CollectRows(rows, pgx.RowToStructByPos[Daily]); err != nil {
		return nil, err
	}

	breakdown := func(expr string) ([]Breakdown, error) {
		rows, err := h.db.Query(ctx, `SELECT `+expr+` AS k, count(*), COALESCE(sum(amount_idr),0) FROM `+liveOrders+` orders WHERE status='paid' GROUP BY k ORDER BY 3 DESC, 1`)
		if err != nil {
			return nil, err
		}
		return pgx.CollectRows(rows, pgx.RowToStructByPos[Breakdown])
	}
	if o.Channels, err = breakdown(`CASE WHEN gateway='shopee' THEN 'shopee' ELSE 'website' END`); err != nil {
		return nil, err
	}
	if o.Packages, err = breakdown(`package_code`); err != nil {
		return nil, err
	}
	if o.Types, err = breakdown(`type`); err != nil {
		return nil, err
	}

	rows, err = h.db.Query(ctx, `SELECT t.slug, t.name, t.tier, t.collection, count(i.id), count(i.paid_at)
		FROM templates t JOIN invitations i ON i.template_id=t.id GROUP BY t.id ORDER BY 5 DESC, 6 DESC, t.id LIMIT 6`)
	if err != nil {
		return nil, err
	}
	if o.TopTemplates, err = pgx.CollectRows(rows, pgx.RowToStructByPos[TopTemplate]); err != nil {
		return nil, err
	}

	rows, err = h.db.Query(ctx, `SELECT i.id::text, i.slug, to_char(i.event_date,'YYYY-MM-DD'), i.status,
		COALESCE(NULLIF(concat_ws(' & ', NULLIF(d.content->'bride'->>'nickname',''), NULLIF(d.content->'groom'->>'nickname','')),''), i.slug),
		t.name, (SELECT count(*) FROM rsvps r WHERE r.invitation_id=i.id)
		FROM invitations i JOIN templates t ON t.id=i.template_id LEFT JOIN invitation_drafts d ON d.invitation_id=i.id
		WHERE i.event_date BETWEEN (now() AT TIME ZONE `+wib+`)::date AND (now() AT TIME ZONE `+wib+`)::date + 30
		  AND i.status <> 'expired' AND i.paid_at IS NOT NULL
		ORDER BY i.event_date, i.slug LIMIT 8`)
	if err != nil {
		return nil, err
	}
	if o.Upcoming, err = pgx.CollectRows(rows, pgx.RowToStructByPos[Upcoming]); err != nil {
		return nil, err
	}

	rows, err = h.db.Query(ctx, `SELECT i.slug, o.package_code, o.type, o.amount_idr, o.status, o.gateway, o.created_at
		FROM orders o JOIN invitations i ON i.id=o.invitation_id ORDER BY o.created_at DESC LIMIT 6`)
	if err != nil {
		return nil, err
	}
	if o.Recent, err = pgx.CollectRows(rows, pgx.RowToStructByPos[RecentOrder]); err != nil {
		return nil, err
	}
	return o, nil
}
