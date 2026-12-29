// Package httpx holds HTTP helpers: JSON I/O, typed errors and middleware.
package httpx

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net"
	"net/http"
	"runtime/debug"
	"strings"
	"time"

	"github.com/go-chi/chi/v5/middleware"
)

// Error is an API error with an HTTP status and a stable machine code.
type Error struct {
	Status  int
	Code    string
	Message string
	Fields  map[string]string
}

func (e *Error) Error() string { return e.Code + ": " + e.Message }

func NewError(status int, code, msg string) *Error {
	return &Error{Status: status, Code: code, Message: msg}
}

var (
	ErrNotFound     = NewError(http.StatusNotFound, "NOT_FOUND", "Data tidak ditemukan")
	ErrUnauthorized = NewError(http.StatusUnauthorized, "UNAUTHORIZED", "Silakan masuk terlebih dahulu")
	ErrForbidden    = NewError(http.StatusForbidden, "FORBIDDEN", "Akses ditolak")
	ErrRateLimited  = NewError(http.StatusTooManyRequests, "RATE_LIMITED", "Terlalu banyak permintaan, coba lagi sebentar lagi")
	ErrBadJSON      = NewError(http.StatusBadRequest, "BAD_REQUEST", "Format permintaan tidak valid")
)

func Validation(fields map[string]string) *Error {
	return &Error{Status: http.StatusUnprocessableEntity, Code: "VALIDATION_FAILED", Message: "Periksa kembali isian Anda", Fields: fields}
}

func JSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if v != nil {
		_ = json.NewEncoder(w).Encode(v)
	}
}

func Fail(w http.ResponseWriter, r *http.Request, err error) {
	var ae *Error
	if errors.As(err, &ae) {
		body := map[string]any{"code": ae.Code, "message": ae.Message}
		if len(ae.Fields) > 0 {
			body["fields"] = ae.Fields
		}
		JSON(w, ae.Status, map[string]any{"error": body})
		return
	}
	if errors.Is(err, context.Canceled) {
		return
	}
	slog.ErrorContext(r.Context(), "internal error", "err", err, "path", r.URL.Path, "req_id", middleware.GetReqID(r.Context()))
	JSON(w, http.StatusInternalServerError, map[string]any{"error": map[string]any{"code": "INTERNAL", "message": "Terjadi kesalahan pada server"}})
}

// Decode reads a JSON body (max 256 KiB) rejecting unknown fields.
func Decode(r *http.Request, v any) error {
	dec := json.NewDecoder(io.LimitReader(r.Body, 256<<10))
	dec.DisallowUnknownFields()
	if err := dec.Decode(v); err != nil {
		return &Error{Status: http.StatusBadRequest, Code: "BAD_REQUEST", Message: fmt.Sprintf("Format permintaan tidak valid: %v", err)}
	}
	return nil
}

// Handler adapts a func returning error into an http.HandlerFunc.
func Handler(fn func(w http.ResponseWriter, r *http.Request) error) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if err := fn(w, r); err != nil {
			Fail(w, r, err)
		}
	}
}

// SecurityHeaders sets baseline headers for every API response.
func SecurityHeaders(noindex bool) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			h := w.Header()
			h.Set("X-Content-Type-Options", "nosniff")
			h.Set("Referrer-Policy", "strict-origin-when-cross-origin")
			h.Set("Strict-Transport-Security", "max-age=63072000; includeSubDomains")
			h.Set("X-Frame-Options", "DENY")
			h.Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
			h.Set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()")
			h.Set("Cache-Control", "no-store")
			if noindex {
				h.Set("X-Robots-Tag", "noindex, nofollow")
			}
			next.ServeHTTP(w, r)
		})
	}
}

func Recoverer(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if rec := recover(); rec != nil && rec != http.ErrAbortHandler {
				slog.Error("panic", "panic", rec, "stack", string(debug.Stack()))
				Fail(w, r, errors.New("panic"))
			}
		}()
		next.ServeHTTP(w, r)
	})
}

func Logger(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ww := middleware.NewWrapResponseWriter(w, r.ProtoMajor)
		start := time.Now()
		next.ServeHTTP(ww, r)
		slog.Info("http", "method", r.Method, "path", r.URL.Path, "status", ww.Status(),
			"dur_ms", time.Since(start).Milliseconds(), "req_id", middleware.GetReqID(r.Context()), "ip", ClientIP(r))
	})
}

type ctxKey int

const ipKey ctxKey = 1

// RealIP resolves the client IP from a single trusted header (set by the proxy).
func RealIP(header string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			ip := ""
			if header != "" {
				v := r.Header.Get(header)
				if header == "X-Forwarded-For" {
					v, _, _ = strings.Cut(v, ",")
				}
				if p := net.ParseIP(strings.TrimSpace(v)); p != nil {
					ip = p.String()
				}
			}
			if ip == "" {
				ip, _, _ = net.SplitHostPort(r.RemoteAddr)
			}
			next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), ipKey, ip)))
		})
	}
}

func ClientIP(r *http.Request) string {
	if v, ok := r.Context().Value(ipKey).(string); ok {
		return v
	}
	ip, _, _ := net.SplitHostPort(r.RemoteAddr)
	return ip
}
