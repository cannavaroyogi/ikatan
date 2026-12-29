// Package auth implements email OTP + Google OAuth login, Redis sessions and CSRF.
package auth

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"log/slog"
	"math/big"
	"net"
	"net/http"
	"net/mail"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/redis/go-redis/v9"

	"ikatan.live/backend/internal/platform/audit"
	"ikatan.live/backend/internal/platform/config"
	"ikatan.live/backend/internal/platform/db"
	"ikatan.live/backend/internal/platform/httpx"
	mailpkg "ikatan.live/backend/internal/platform/mail"
	"ikatan.live/backend/internal/platform/queue"
	"ikatan.live/backend/internal/platform/ratelimit"
)

const (
	SessionCookie = "ikatan_session"
	CSRFCookie    = "ikatan_csrf"
	CSRFHeader    = "X-CSRF-Token"
	sessionTTL    = 7 * 24 * time.Hour
	otpTTL        = 5 * time.Minute
	otpMaxTries   = 5
)

type User struct {
	ID       uuid.UUID `json:"id"`
	Email    string    `json:"email"`
	Name     string    `json:"name"`
	Provider string    `json:"auth_provider"`
	IsAdmin  bool      `json:"is_admin"`
}

type Service struct {
	cfg   *config.Config
	db    *db.DB
	rdb   *redis.Client
	rl    *ratelimit.Limiter
	queue *queue.Queue
}

func NewService(cfg *config.Config, d *db.DB, rdb *redis.Client, rl *ratelimit.Limiter, q *queue.Queue) *Service {
	return &Service{cfg: cfg, db: d, rdb: rdb, rl: rl, queue: q}
}

func randToken(n int) string {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		panic(err)
	}
	return base64.RawURLEncoding.EncodeToString(b)
}

func hashHex(s string) string {
	h := sha256.Sum256([]byte(s))
	return hex.EncodeToString(h[:])
}

func normalizeEmail(s string) (string, bool) {
	s = strings.ToLower(strings.TrimSpace(s))
	a, err := mail.ParseAddress(s)
	if err != nil || a.Address != s || len(s) > 254 {
		return "", false
	}
	return s, true
}

// ---------------- sessions ----------------

func sessKey(id string) string { return "sess:" + hashHex(id) }

func (s *Service) createSession(ctx context.Context, w http.ResponseWriter, r *http.Request, uid uuid.UUID) error {
	// rotate: drop any existing session id presented by the browser
	if c, err := r.Cookie(SessionCookie); err == nil {
		s.rdb.Del(ctx, sessKey(c.Value))
	}
	id := randToken(32) // 256-bit
	if err := s.rdb.Set(ctx, sessKey(id), uid.String(), sessionTTL).Err(); err != nil {
		return err
	}
	http.SetCookie(w, &http.Cookie{Name: SessionCookie, Value: id, Path: "/", HttpOnly: true, Secure: s.cfg.CookieSecure,
		SameSite: http.SameSiteLaxMode, MaxAge: int(sessionTTL.Seconds())})
	s.setCSRF(w) // fresh CSRF token after login
	return nil
}

func (s *Service) destroySession(ctx context.Context, w http.ResponseWriter, r *http.Request) {
	if c, err := r.Cookie(SessionCookie); err == nil {
		s.rdb.Del(ctx, sessKey(c.Value))
	}
	http.SetCookie(w, &http.Cookie{Name: SessionCookie, Value: "", Path: "/", HttpOnly: true, Secure: s.cfg.CookieSecure, SameSite: http.SameSiteLaxMode, MaxAge: -1})
}

// DestroyAllForUser is not tracked per-user; callers delete the current session.

type ctxKey int

const userKey ctxKey = 1

func UserFrom(ctx context.Context) *User {
	u, _ := ctx.Value(userKey).(*User)
	return u
}

// ActingAdmin is set when an admin works on a customer's invitation (see orderform.AdminAccess):
// the request user is swapped to the owner, and this records who really acted.
type ActingAdmin struct {
	AdminID    uuid.UUID `json:"-"`
	AdminEmail string    `json:"admin_email"`
	OwnerEmail string    `json:"owner_email"`
}

const actingKey ctxKey = 2

// ActAs returns ctx whose user is owner, remembering the admin behind the request.
func ActAs(ctx context.Context, owner *User, a ActingAdmin) context.Context {
	return context.WithValue(context.WithValue(ctx, userKey, owner), actingKey, &a)
}

func ActingAdminFrom(ctx context.Context) *ActingAdmin {
	a, _ := ctx.Value(actingKey).(*ActingAdmin)
	return a
}

// NormalizeEmail lower-cases and validates a bare address.
func NormalizeEmail(s string) (string, bool) { return normalizeEmail(s) }

// Session middleware loads the user (if any) and slides the idle timeout.
func (s *Service) Session(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		c, err := r.Cookie(SessionCookie)
		if err != nil || c.Value == "" {
			next.ServeHTTP(w, r)
			return
		}
		ctx := r.Context()
		key := sessKey(c.Value)
		uidStr, err := s.rdb.GetEx(ctx, key, sessionTTL).Result()
		if err != nil {
			if !errors.Is(err, redis.Nil) {
				slog.ErrorContext(ctx, "session lookup", "err", err)
			}
			next.ServeHTTP(w, r)
			return
		}
		uid, err := uuid.Parse(uidStr)
		if err != nil {
			next.ServeHTTP(w, r)
			return
		}
		var u User
		err = s.db.QueryRow(ctx, `SELECT id, email, name, auth_provider, is_admin FROM users WHERE id=$1`, uid).
			Scan(&u.ID, &u.Email, &u.Name, &u.Provider, &u.IsAdmin)
		if err != nil {
			s.rdb.Del(ctx, key)
			next.ServeHTTP(w, r)
			return
		}
		// ADMIN_EMAILS is the single source of truth: adding or removing an
		// address takes effect on the next request after the API restarts.
		u.IsAdmin = s.cfg.AdminEmails[strings.ToLower(u.Email)]
		next.ServeHTTP(w, r.WithContext(context.WithValue(ctx, userKey, &u)))
	})
}

func RequireUser(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if UserFrom(r.Context()) == nil {
			httpx.Fail(w, r, httpx.ErrUnauthorized)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func RequireAdmin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		u := UserFrom(r.Context())
		if u == nil || !u.IsAdmin {
			httpx.Fail(w, r, httpx.ErrNotFound)
			return
		}
		next.ServeHTTP(w, r)
	})
}

// UserRateLimit: 60/min per user on the dashboard API.
func (s *Service) UserRateLimit(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if u := UserFrom(r.Context()); u != nil {
			ok, err := s.rl.Allow(r.Context(), "user:"+u.ID.String(), ratelimit.DashboardUser)
			if err != nil {
				slog.Error("ratelimit", "err", err)
			}
			if !ok {
				httpx.Fail(w, r, httpx.ErrRateLimited)
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}

// ---------------- CSRF (double submit) ----------------

func (s *Service) setCSRF(w http.ResponseWriter) string {
	t := randToken(24)
	http.SetCookie(w, &http.Cookie{Name: CSRFCookie, Value: t, Path: "/", HttpOnly: false, Secure: s.cfg.CookieSecure, SameSite: http.SameSiteLaxMode, MaxAge: int(sessionTTL.Seconds())})
	return t
}

// CSRF issues a token cookie when missing and, for unsafe methods, requires the header to match.
func (s *Service) CSRF(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		c, err := r.Cookie(CSRFCookie)
		if err != nil || c.Value == "" {
			s.setCSRF(w)
		}
		switch r.Method {
		case http.MethodGet, http.MethodHead, http.MethodOptions:
			next.ServeHTTP(w, r)
			return
		}
		h := r.Header.Get(CSRFHeader)
		if err != nil || c.Value == "" || h == "" || subtle.ConstantTimeCompare([]byte(h), []byte(c.Value)) != 1 {
			httpx.Fail(w, r, httpx.NewError(http.StatusForbidden, "CSRF_FAILED", "Sesi kedaluwarsa, muat ulang halaman"))
			return
		}
		next.ServeHTTP(w, r)
	})
}

// ---------------- users ----------------

func (s *Service) upsertUser(ctx context.Context, email, name, provider string) (uuid.UUID, error) {
	var id uuid.UUID
	isAdmin := s.cfg.AdminEmails[email]
	err := s.db.QueryRow(ctx, `
		INSERT INTO users (email, name, auth_provider, is_admin, accepted_terms_at)
		VALUES ($1, $2, $3, $4, now())
		ON CONFLICT (email) DO UPDATE SET
		  is_admin = EXCLUDED.is_admin,
		  name = CASE WHEN users.name = '' THEN EXCLUDED.name ELSE users.name END
		RETURNING id`, email, name, provider, isAdmin).Scan(&id)
	return id, err
}

// ---------------- OTP ----------------

func otpKey(email string) string { return "otp:" + hashHex(email) }

func otpHash(email, code string) string { return hashHex(email + ":" + code) }

func (s *Service) RequestOTP(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		Email       string `json:"email"`
		AcceptTerms bool   `json:"accept_terms"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	email, ok := normalizeEmail(in.Email)
	if !ok {
		return httpx.Validation(map[string]string{"email": "Email tidak valid"})
	}
	if !in.AcceptTerms {
		return httpx.Validation(map[string]string{"accept_terms": "Setujui syarat layanan & kebijakan privasi"})
	}
	ctx := r.Context()
	// Layered limits, cheapest/most specific first so one noisy sender is stopped
	// before it can use up the site-wide budget that protects the SMTP account.
	ip := ipBucket(httpx.ClientIP(r))
	for _, k := range []struct {
		key  string
		rule ratelimit.Rule
	}{
		{"otp:m:" + hashHex(email), ratelimit.OTPPerMinute},
		{"otp:h:" + hashHex(email), ratelimit.OTPPerHour},
		{"otp:d:" + hashHex(email), ratelimit.OTPPerDay},
		{"otp:ip:" + ip, ratelimit.OTPIPPerHour},
		{"otp:ipd:" + ip, ratelimit.OTPIPPerDay},
		{"otp:all:h", ratelimit.Rule{Burst: s.cfg.OTPGlobalPerHour, Per: time.Hour}},
		{"otp:all:d", ratelimit.Rule{Burst: s.cfg.OTPGlobalPerDay, Per: 24 * time.Hour}},
	} {
		allowed, err := s.rl.Allow(ctx, k.key, k.rule)
		if err != nil {
			return err // fail closed for OTP
		}
		if !allowed {
			if strings.HasPrefix(k.key, "otp:all:") {
				slog.Warn("otp: site-wide email limit reached", "bucket", k.key)
			}
			return httpx.ErrRateLimited
		}
	}
	n, err := rand.Int(rand.Reader, big.NewInt(1_000_000))
	if err != nil {
		return err
	}
	code := fmt.Sprintf("%06d", n.Int64())
	if err := s.rdb.HSet(ctx, otpKey(email), "h", otpHash(email, code), "tries", 0).Err(); err != nil {
		return err
	}
	s.rdb.Expire(ctx, otpKey(email), otpTTL)

	msg := mailpkg.OTPMessage(email, code, s.cfg.BaseURL, int(otpTTL.Minutes()))
	if err := s.queue.Enqueue(ctx, queue.TypeSendEmail, msg); err != nil {
		return err
	}
	resp := map[string]any{"ok": true, "expires_in": int(otpTTL.Seconds())}
	if s.cfg.IsDev() && !s.cfg.MailConfigured() {
		resp["dev_code"] = code // local development without SMTP only
	}
	httpx.JSON(w, http.StatusOK, resp)
	return nil
}

func (s *Service) VerifyOTP(w http.ResponseWriter, r *http.Request) error {
	var in struct {
		Email string `json:"email"`
		Code  string `json:"code"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		return err
	}
	email, ok := normalizeEmail(in.Email)
	if !ok || len(in.Code) != 6 {
		return httpx.Validation(map[string]string{"code": "Kode tidak valid"})
	}
	ctx := r.Context()
	key := otpKey(email)
	tries, err := s.rdb.HIncrBy(ctx, key, "tries", 1).Result()
	if err != nil {
		return err
	}
	stored, err := s.rdb.HGet(ctx, key, "h").Result()
	if errors.Is(err, redis.Nil) || stored == "" {
		s.rdb.Del(ctx, key)
		return httpx.NewError(http.StatusBadRequest, "OTP_EXPIRED", "Kode kedaluwarsa, minta kode baru")
	}
	if err != nil {
		return err
	}
	if tries > otpMaxTries {
		s.rdb.Del(ctx, key)
		return httpx.NewError(http.StatusTooManyRequests, "OTP_LOCKED", "Terlalu banyak percobaan, minta kode baru")
	}
	if subtle.ConstantTimeCompare([]byte(stored), []byte(otpHash(email, in.Code))) != 1 {
		return httpx.NewError(http.StatusBadRequest, "OTP_INVALID", fmt.Sprintf("Kode salah. Sisa %d percobaan", otpMaxTries-tries))
	}
	s.rdb.Del(ctx, key)
	name, _, _ := strings.Cut(email, "@")
	uid, err := s.upsertUser(ctx, email, name, "email")
	if err != nil {
		return err
	}
	if err := s.createSession(ctx, w, r, uid); err != nil {
		return err
	}
	audit.Log(ctx, s.db, r, &uid, audit.Login, "user:"+uid.String(), map[string]any{"method": "otp"})
	httpx.JSON(w, http.StatusOK, map[string]any{"ok": true})
	return nil
}

func (s *Service) Me(w http.ResponseWriter, r *http.Request) error {
	u := UserFrom(r.Context())
	mode, access := "mock", "admins"
	_ = s.db.QueryRow(r.Context(), `SELECT mode, test_access FROM payment_settings`).Scan(&mode, &access)
	// Non-admins never see a test mode while it is limited to admins: for them payment is "testing".
	isAdmin := u != nil && u.IsAdmin
	approval := false
	if mode != "production" && !isAdmin {
		switch access {
		case "approval":
			approval = true
		case "open":
		default:
			mode = "testing"
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"user": u, "google_enabled": s.cfg.GoogleClientID != "", "env": s.cfg.Env,
		"mock_payment": s.cfg.MockPaymentEnabled() && mode == "mock", "payment_mode": mode, "payment_approval": approval})
	return nil
}

func (s *Service) Logout(w http.ResponseWriter, r *http.Request) error {
	if u := UserFrom(r.Context()); u != nil {
		audit.Log(r.Context(), s.db, r, &u.ID, audit.Logout, "user:"+u.ID.String(), nil)
	}
	s.destroySession(r.Context(), w, r)
	httpx.JSON(w, http.StatusOK, map[string]any{"ok": true})
	return nil
}

// LogoutCurrent is used by account deletion.
func (s *Service) LogoutCurrent(w http.ResponseWriter, r *http.Request) {
	s.destroySession(r.Context(), w, r)
}

// ipBucket groups IPv6 clients by /64: one host usually controls a whole /64,
// so per-address limits alone are trivial to rotate around.
func ipBucket(ip string) string {
	p := net.ParseIP(ip)
	if p == nil {
		return ip
	}
	if p.To4() != nil {
		return p.String()
	}
	return p.Mask(net.CIDRMask(64, 128)).String() + "/64"
}
