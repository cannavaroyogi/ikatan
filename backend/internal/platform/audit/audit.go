// Package audit records sensitive actions.
package audit

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"

	"github.com/google/uuid"

	"ikatan.live/backend/internal/platform/db"
	"ikatan.live/backend/internal/platform/httpx"
)

const (
	Login           = "auth.login"
	Logout          = "auth.logout"
	Publish         = "invitation.publish"
	OrderPaid       = "order.paid"
	PackageChanged  = "invitation.package_changed"
	Refund          = "order.refund"
	DeleteAccount   = "account.delete"
	DeleteInv       = "invitation.delete"
	ExportData      = "account.export"
	AdminTemplate   = "admin.template_update"
	AdminWish       = "admin.wish_moderate"
	AdminFormNew    = "admin.form_create"
	AdminFormEdit   = "admin.form_update"
	AdminActAs      = "admin.act_as"
	AdminPayment    = "admin.payment_mode"
	OrderApproved   = "order.approved"
	OrderRejected   = "order.rejected"
	FormSubmit      = "form.submit"
	AdminSiteReview = "admin.site_review"
	SlugChange      = "invitation.slug_change"
)

// Log writes an audit entry. Failures are logged, never returned: auditing must not block the action.
func Log(ctx context.Context, q db.Querier, r *http.Request, actor *uuid.UUID, action, target string, meta map[string]any) {
	ip, ua := "", ""
	if r != nil {
		ip, ua = httpx.ClientIP(r), r.UserAgent()
		if len(ua) > 300 {
			ua = ua[:300]
		}
	}
	if meta == nil {
		meta = map[string]any{}
	}
	m, _ := json.Marshal(meta)
	if _, err := q.Exec(ctx, `INSERT INTO audit_logs (actor_id, action, target, ip, user_agent, meta) VALUES ($1,$2,$3,$4,$5,$6)`,
		actor, action, target, ip, ua, m); err != nil {
		slog.ErrorContext(ctx, "audit log failed", "err", err, "action", action)
	}
}
