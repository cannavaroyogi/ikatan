package app

import (
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"

	"ikatan.live/backend/internal/account"
	"ikatan.live/backend/internal/admin"
	"ikatan.live/backend/internal/auth"
	"ikatan.live/backend/internal/guest"
	"ikatan.live/backend/internal/invitation"
	"ikatan.live/backend/internal/orderform"
	"ikatan.live/backend/internal/payment"
	"ikatan.live/backend/internal/platform/httpx"
	"ikatan.live/backend/internal/platform/queue"
	"ikatan.live/backend/internal/platform/ratelimit"
	"ikatan.live/backend/internal/platform/storage"
	"ikatan.live/backend/internal/reel"
	"ikatan.live/backend/internal/rsvp"
	"ikatan.live/backend/internal/upload"
)

// Router builds the full HTTP API.
func Router(d *Deps) http.Handler {
	cfg := d.Cfg
	rl := ratelimit.New(d.Redis)
	q := queue.New(d.Redis)
	authSvc := auth.NewService(cfg, d.DB, d.Redis, rl, q)
	invSvc := invitation.NewService(d.DB)
	paySvc := payment.NewService(d.DB, cfg, invSvc)

	invH := invitation.NewHandler(invSvc, d.DB)
	payH := payment.NewHandler(paySvc, d.DB, rl)
	guestH := guest.NewHandler(cfg, d.DB, guest.NewTokens(cfg.GuestTokenSecret))
	rsvpH := rsvp.NewHandler(d.DB, invSvc, rl)
	upH := upload.NewHandler(d.DB, d.Store, q, cfg.GuestTokenSecret)
	siteH := &upload.ReviewHandler{DB: d.DB, Queue: q, Secret: cfg.GuestTokenSecret, BaseURL: cfg.BaseURL}
	adminH := admin.NewHandler(d.DB)
	accH := account.NewHandler(d.DB, d.Store, authSvc)
	formH := orderform.NewHandler(d.DB, rl)
	reelH := &reel.Handler{DB: d.DB, Cfg: cfg}

	r := chi.NewRouter()
	r.Use(middleware.RequestID, httpx.RealIP(cfg.ClientIPHeader), httpx.Logger, httpx.Recoverer,
		httpx.SecurityHeaders(!cfg.IsProd()), timeoutExcept(30*time.Second, "/v1/uploads/local", "/media/"))

	r.Get("/healthz", func(w http.ResponseWriter, _ *http.Request) { w.Write([]byte("ok")) })
	r.Get("/media/{file}", upload.ServeMedia(d.Store))
	r.Get("/media/site/{mid}/{key}/*", upload.ServeSite(d.DB, d.Store, cfg.GuestTokenSecret)) // sandboxed customer HTML

	r.Route("/v1", func(r chi.Router) {
		// Webhooks: no session, no CSRF (signature-verified instead).
		r.Post("/webhooks/payment/{gateway}", httpx.Handler(payH.Webhook))
		if l, ok := d.Store.(*storage.Local); ok {
			r.Put("/uploads/local", upload.LocalPut(l)) // authorised by HMAC-signed URL
		}
		// Public guest endpoints: no CSRF (no ambient auth), IP rate-limited per invitation.
		r.Route("/public", rsvpH.PublicRoutes)
		r.Route("/render", reelH.PublicRoutes) // token-authorised; only the story-video render page uses it
		// Order forms (Shopee buyers): no session, no CSRF; guarded by token + activation code + IP rate limit.
		r.Route("/forms", formH.PublicRoutes)
		r.Get("/packages", httpx.Handler(catalogPackages(d)))
		r.Get("/templates", httpx.Handler(catalogTemplates(d)))

		r.Group(func(r chi.Router) {
			r.Use(authSvc.Session, authSvc.CSRF)
			r.Get("/auth/me", httpx.Handler(authSvc.Me))
			r.Post("/auth/otp/request", httpx.Handler(authSvc.RequestOTP))
			r.Post("/auth/otp/verify", httpx.Handler(authSvc.VerifyOTP))
			r.Post("/auth/logout", httpx.Handler(authSvc.Logout))
			r.Get("/auth/google/start", httpx.Handler(authSvc.GoogleStart))
			r.Get("/auth/google/callback", httpx.Handler(authSvc.GoogleCallback))

			r.Group(func(r chi.Router) {
				r.Use(auth.RequireUser, authSvc.UserRateLimit)
				r.Route("/invitations", func(r chi.Router) {
					invH.CollectionRoutes(r)
					r.Route("/{id}", func(r chi.Router) {
						r.Use(formH.AdminAccess)
						invH.ItemRoutes(r)
						r.Route("/orders", payH.InvitationRoutes)
						r.Route("/guests", guestH.Routes)
						rsvpH.OwnerRoutes(r)
						upH.Routes(r)
						reelH.OwnerRoutes(r)
					})
				})
				r.Route("/account", accH.Routes)
				if cfg.MockPaymentEnabled() {
					r.Post("/dev/orders/{id}/mark-paid", httpx.Handler(payH.DevMarkPaid))
				}
				r.With(auth.RequireAdmin).Route("/admin", func(r chi.Router) {
					adminH.Routes(r)
					r.Route("/forms", formH.AdminRoutes)
					r.Route("/payments", payH.AdminRoutes)
					r.Route("/sites", siteH.Routes)
				})
			})
		})
	})
	return r
}

func catalogPackages(d *Deps) func(http.ResponseWriter, *http.Request) error {
	return func(w http.ResponseWriter, r *http.Request) error {
		rows, err := d.DB.Query(r.Context(), `SELECT code, name, price_idr, revision_limit FROM packages ORDER BY price_idr`)
		if err != nil {
			return err
		}
		defer rows.Close()
		out := []map[string]any{}
		for rows.Next() {
			var code, name string
			var price int
			var lim *int
			if err := rows.Scan(&code, &name, &price, &lim); err != nil {
				return err
			}
			out = append(out, map[string]any{"code": code, "name": name, "price_idr": price, "revision_limit": lim})
		}
		httpx.JSON(w, http.StatusOK, map[string]any{"packages": out})
		return rows.Err()
	}
}

func catalogTemplates(d *Deps) func(http.ResponseWriter, *http.Request) error {
	return func(w http.ResponseWriter, r *http.Request) error {
		rows, err := d.DB.Query(r.Context(), `SELECT slug, name, tier, collection FROM templates WHERE is_active ORDER BY id`)
		if err != nil {
			return err
		}
		defer rows.Close()
		out := []map[string]string{}
		for rows.Next() {
			var s, n, t, col string
			if err := rows.Scan(&s, &n, &t, &col); err != nil {
				return err
			}
			out = append(out, map[string]string{"slug": s, "name": n, "tier": t, "collection": col})
		}
		httpx.JSON(w, http.StatusOK, map[string]any{"templates": out})
		return rows.Err()
	}
}

// timeoutExcept is chi's request timeout, except for large uploads and media downloads (videos), which set their own
// read/write deadlines and may legitimately take minutes on a phone connection.
func timeoutExcept(d time.Duration, prefixes ...string) func(http.Handler) http.Handler {
	t := middleware.Timeout(d)
	return func(next http.Handler) http.Handler {
		limited := t(next)
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			for _, p := range prefixes {
				if strings.HasPrefix(r.URL.Path, p) {
					next.ServeHTTP(w, r)
					return
				}
			}
			limited.ServeHTTP(w, r)
		})
	}
}
