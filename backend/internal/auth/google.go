package auth

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"golang.org/x/oauth2"
	"golang.org/x/oauth2/google"

	"ikatan.live/backend/internal/platform/audit"
	"ikatan.live/backend/internal/platform/httpx"
)

const oauthCookie = "ikatan_oauth"

func (s *Service) oauthConfig() *oauth2.Config {
	return &oauth2.Config{
		ClientID:     s.cfg.GoogleClientID,
		ClientSecret: s.cfg.GoogleClientSecret,
		RedirectURL:  s.cfg.BaseURL + "/v1/auth/google/callback",
		Scopes:       []string{"openid", "email", "profile"},
		Endpoint:     google.Endpoint,
	}
}

// GoogleStart redirects to Google with PKCE + state bound to a browser cookie.
func (s *Service) GoogleStart(w http.ResponseWriter, r *http.Request) error {
	if s.cfg.GoogleClientID == "" {
		return httpx.ErrNotFound
	}
	state := randToken(24)
	verifier := oauth2.GenerateVerifier()
	if err := s.rdb.Set(r.Context(), "oauth:"+hashHex(state), verifier, 10*time.Minute).Err(); err != nil {
		return err
	}
	http.SetCookie(w, &http.Cookie{Name: oauthCookie, Value: state, Path: "/v1/auth/google", HttpOnly: true, Secure: s.cfg.CookieSecure, SameSite: http.SameSiteLaxMode, MaxAge: 600})
	http.Redirect(w, r, s.oauthConfig().AuthCodeURL(state, oauth2.S256ChallengeOption(verifier)), http.StatusFound)
	return nil
}

func (s *Service) GoogleCallback(w http.ResponseWriter, r *http.Request) error {
	if s.cfg.GoogleClientID == "" {
		return httpx.ErrNotFound
	}
	ctx := r.Context()
	fail := func() error { http.Redirect(w, r, "/masuk?error=google", http.StatusFound); return nil }
	state := r.URL.Query().Get("state")
	c, err := r.Cookie(oauthCookie)
	if err != nil || state == "" || c.Value != state {
		return fail()
	}
	http.SetCookie(w, &http.Cookie{Name: oauthCookie, Value: "", Path: "/v1/auth/google", MaxAge: -1})
	verifier, err := s.rdb.GetDel(ctx, "oauth:"+hashHex(state)).Result()
	if err != nil {
		return fail()
	}
	cfg := s.oauthConfig()
	tok, err := cfg.Exchange(ctx, r.URL.Query().Get("code"), oauth2.VerifierOption(verifier))
	if err != nil {
		return fail()
	}
	resp, err := cfg.Client(ctx, tok).Get("https://openidconnect.googleapis.com/v1/userinfo")
	if err != nil {
		return fail()
	}
	defer resp.Body.Close()
	var info struct {
		Email         string `json:"email"`
		EmailVerified bool   `json:"email_verified"`
		Name          string `json:"name"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&info); err != nil || !info.EmailVerified {
		return fail()
	}
	email, ok := normalizeEmail(info.Email)
	if !ok {
		return fail()
	}
	name := strings.TrimSpace(info.Name)
	if len(name) > 60 {
		name = name[:60]
	}
	uid, err := s.upsertUser(ctx, email, name, "google")
	if err != nil {
		return err
	}
	if err := s.createSession(ctx, w, r, uid); err != nil {
		return err
	}
	audit.Log(ctx, s.db, r, &uid, audit.Login, "user:"+uid.String(), map[string]any{"method": "google"})
	http.Redirect(w, r, "/dashboard", http.StatusFound)
	return nil
}
