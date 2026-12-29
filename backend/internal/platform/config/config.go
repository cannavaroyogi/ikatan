// Package config loads per-environment settings from environment variables.
package config

import (
	"errors"
	"fmt"
	"os"
	"strconv"
	"strings"
)

type Config struct {
	Env         string // development | staging | production
	BaseURL     string // e.g. https://ikatan.live
	HTTPAddr    string
	DatabaseURL string
	RedisURL    string

	PaymentProvider string // mock | <gateway>

	GuestTokenSecret []byte
	CookieSecure     bool
	ClientIPHeader   string // "" | CF-Connecting-IP | X-Forwarded-For | X-Real-IP
	AdminEmails      map[string]bool

	BasicRevisionLimit int
	// Site-wide caps on OTP emails (all recipients together), against bots on many IPs.
	OTPGlobalPerHour int
	OTPGlobalPerDay  int
	RetentionDays    int
	// Story video export: the renderer service, the web origin it loads pages from, how long files are kept.
	RenderURL          string
	WebInternalURL     string
	ReelRetentionHours int
	ReelMaxTotalMB     int

	GoogleClientID     string
	GoogleClientSecret string

	StorageDriver    string // local | s3
	LocalDir         string
	S3Endpoint       string
	S3AccessKey      string
	S3SecretKey      string
	S3Bucket         string
	S3UseSSL         bool
	S3PublicEndpoint string // host used inside presigned URLs (browser-reachable)

	SMTPHost string
	SMTPPort int
	SMTPUser string
	SMTPPass string
	SMTPFrom string

	DoitBaseURL string
	Doit        map[string]DoitKeys
}

func (c *Config) IsDev() bool  { return c.Env == "development" }
func (c *Config) IsProd() bool { return c.Env == "production" }

// MailConfigured: real email delivery is set up, so OTP codes must never be echoed to the browser.
func (c *Config) MailConfigured() bool { return c.SMTPHost != "" }

// MockPaymentEnabled reports whether the dev-only mark-paid endpoint may be registered.
// DoitKeys are one doit.id environment's credentials (pb_test_… for sandbox, pb_live_… for production).
type DoitKeys struct{ APIKey, WebhookSecret string }

func (c *Config) MockPaymentEnabled() bool {
	return c.Env == "development" && c.PaymentProvider == "mock"
}

func Load() (*Config, error) {
	c := &Config{
		Env:                env("APP_ENV", "development"),
		BaseURL:            strings.TrimRight(env("APP_BASE_URL", "http://localhost:3000"), "/"),
		HTTPAddr:           env("HTTP_ADDR", ":8080"),
		DatabaseURL:        env("DATABASE_URL", "postgres://ikatan:ikatan@localhost:5432/ikatan?sslmode=disable"),
		RedisURL:           env("REDIS_URL", "redis://localhost:6379/0"),
		PaymentProvider:    env("PAYMENT_PROVIDER", "mock"),
		GuestTokenSecret:   []byte(os.Getenv("GUEST_TOKEN_SECRET")),
		CookieSecure:       envBool("COOKIE_SECURE", false),
		ClientIPHeader:     os.Getenv("CLIENT_IP_HEADER"),
		AdminEmails:        map[string]bool{},
		BasicRevisionLimit: envInt("BASIC_REVISION_LIMIT", 3),
		OTPGlobalPerHour:   envInt("OTP_GLOBAL_PER_HOUR", 300),
		OTPGlobalPerDay:    envInt("OTP_GLOBAL_PER_DAY", 2000),
		RetentionDays:      envInt("RETENTION_DAYS", 30),
		RenderURL:          strings.TrimRight(os.Getenv("RENDER_URL"), "/"),
		WebInternalURL:     strings.TrimRight(env("WEB_INTERNAL_URL", "http://127.0.0.1:3000"), "/"),
		ReelRetentionHours: envInt("REEL_RETENTION_HOURS", 72),
		ReelMaxTotalMB:     envInt("REEL_MAX_TOTAL_MB", 500),
		GoogleClientID:     os.Getenv("GOOGLE_CLIENT_ID"),
		GoogleClientSecret: os.Getenv("GOOGLE_CLIENT_SECRET"),
		StorageDriver:      env("STORAGE_DRIVER", "local"),
		LocalDir:           env("STORAGE_LOCAL_DIR", "./data/storage"),
		S3Endpoint:         os.Getenv("S3_ENDPOINT"),
		S3AccessKey:        os.Getenv("S3_ACCESS_KEY"),
		S3SecretKey:        os.Getenv("S3_SECRET_KEY"),
		S3Bucket:           env("S3_BUCKET", "ikatan"),
		S3UseSSL:           envBool("S3_USE_SSL", false),
		S3PublicEndpoint:   os.Getenv("S3_PUBLIC_ENDPOINT"),
		// SMTP values are trimmed: secrets created with echo/--from-file often carry a trailing newline.
		SMTPHost: strings.TrimSpace(os.Getenv("SMTP_HOST")),
		SMTPPort: envInt("SMTP_PORT", 587),
		SMTPUser: strings.TrimSpace(os.Getenv("SMTP_USER")),
		SMTPPass: strings.TrimSpace(os.Getenv("SMTP_PASS")),
		SMTPFrom: strings.TrimSpace(env("SMTP_FROM", "ikatan.live <no-reply@ikatan.live>")),
		// doit.id (QRIS). Keys come from the optional ikatan-doit secret; the active environment
		// (mock / sandbox / production) is chosen by an admin and stored in payment_settings.
		DoitBaseURL: strings.TrimRight(env("DOIT_BASE_URL", "https://pay.doit.id"), "/"),
		Doit: map[string]DoitKeys{
			"sandbox":    {APIKey: strings.TrimSpace(os.Getenv("DOIT_SANDBOX_API_KEY")), WebhookSecret: strings.TrimSpace(os.Getenv("DOIT_SANDBOX_WEBHOOK_SECRET"))},
			"production": {APIKey: strings.TrimSpace(os.Getenv("DOIT_PRODUCTION_API_KEY")), WebhookSecret: strings.TrimSpace(os.Getenv("DOIT_PRODUCTION_WEBHOOK_SECRET"))},
		},
	}
	for _, e := range strings.Split(os.Getenv("ADMIN_EMAILS"), ",") {
		if e = strings.ToLower(strings.TrimSpace(e)); e != "" {
			c.AdminEmails[e] = true
		}
	}
	return c, c.validate()
}

func (c *Config) validate() error {
	switch c.Env {
	case "development", "staging", "production":
	default:
		return fmt.Errorf("APP_ENV tidak dikenal: %q", c.Env)
	}
	// Fail fast: mock payment must never run in production.
	if c.Env == "production" && c.PaymentProvider == "mock" {
		return errors.New("PAYMENT_PROVIDER=mock dilarang saat APP_ENV=production")
	}
	if len(c.GuestTokenSecret) < 32 {
		if c.Env != "development" {
			return errors.New("GUEST_TOKEN_SECRET wajib minimal 32 byte di luar development")
		}
		c.GuestTokenSecret = []byte("dev-only-guest-token-secret-change-me!!")
	}
	if c.Env != "development" && !c.CookieSecure {
		return errors.New("COOKIE_SECURE wajib true di luar development")
	}
	if c.OTPGlobalPerHour < 1 || c.OTPGlobalPerDay < 1 {
		return errors.New("OTP_GLOBAL_PER_HOUR dan OTP_GLOBAL_PER_DAY wajib minimal 1")
	}
	if c.ReelRetentionHours < 1 || c.ReelMaxTotalMB < 10 {
		return errors.New("REEL_RETENTION_HOURS minimal 1 dan REEL_MAX_TOTAL_MB minimal 10")
	}
	if c.BasicRevisionLimit < 0 {
		return errors.New("BASIC_REVISION_LIMIT tidak boleh negatif")
	}
	if c.StorageDriver != "local" && c.StorageDriver != "s3" {
		return fmt.Errorf("STORAGE_DRIVER tidak dikenal: %q", c.StorageDriver)
	}
	return nil
}

func env(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func envInt(k string, def int) int {
	if v, err := strconv.Atoi(strings.TrimSpace(os.Getenv(k))); err == nil {
		return v
	}
	return def
}

func envBool(k string, def bool) bool {
	if v, err := strconv.ParseBool(os.Getenv(k)); err == nil {
		return v
	}
	return def
}
