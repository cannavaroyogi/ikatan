package payment

// doit.id (PayBridge) QRIS client. Docs: https://doit.id/docs/
// - One host for both environments; the key prefix decides: pb_test_… = sandbox, pb_live_… = production.
// - Auth: "Authorization: Bearer <key>". Every POST needs an Idempotency-Key.
// - Webhooks: header "PayBridge-Signature: t=<unix>,v1=<hex>", v1 = HMAC-SHA256(secret, t + "." + rawBody).
// - Dynamic QR lives ~10 minutes; after that qr_content is null and POST /regenerate-qr issues a new one.

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

type DoitClient struct {
	BaseURL string
	APIKey  string
	HTTP    *http.Client
}

func NewDoitClient(base, key string) *DoitClient {
	return &DoitClient{BaseURL: strings.TrimRight(base, "/"), APIKey: key, HTTP: &http.Client{Timeout: 15 * time.Second}}
}

// DoitPayment is the subset of the payment object we use.
type DoitPayment struct {
	ID          string     `json:"id"`
	Status      string     `json:"status"` // pending | paid | refunded | expired | failed
	Amount      int        `json:"amount"`
	Rail        *string    `json:"rail"`
	Reference   string     `json:"reference"`
	QRContent   *string    `json:"qr_content"`
	HostedURL   string     `json:"hosted_url"`
	FeeAmount   int        `json:"fee_amount"`
	TotalAmount int        `json:"total_amount"`
	ExpiresAt   *time.Time `json:"expires_at"`
	PaidAt      *time.Time `json:"paid_at"`
	Flags       []string   `json:"flags"`
}

// DoitError is a non-2xx answer from doit.id.
type DoitError struct {
	Status int
	Code   string
	Msg    string
}

func (e *DoitError) Error() string { return fmt.Sprintf("doit %d %s: %s", e.Status, e.Code, e.Msg) }

func (c *DoitClient) do(ctx context.Context, method, path, idem string, body any, out any) error {
	var rd io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			return err
		}
		rd = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.BaseURL+path, rd)
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+c.APIKey)
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "ikatan-live-backend/1")
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if idem != "" {
		req.Header.Set("Idempotency-Key", idem)
	}
	resp, err := c.HTTP.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if resp.StatusCode/100 != 2 {
		e := &DoitError{Status: resp.StatusCode}
		var eb struct {
			Error   any    `json:"error"`
			Code    string `json:"code"`
			Message string `json:"message"`
		}
		if json.Unmarshal(raw, &eb) == nil {
			e.Code, e.Msg = eb.Code, eb.Message
			switch v := eb.Error.(type) {
			case string:
				if e.Code == "" {
					e.Code = v
				}
			case map[string]any:
				if s, ok := v["code"].(string); ok && e.Code == "" {
					e.Code = s
				}
				if s, ok := v["message"].(string); ok && e.Msg == "" {
					e.Msg = s
				}
			}
		}
		if e.Msg == "" {
			e.Msg = strings.TrimSpace(string(raw[:min(len(raw), 200)]))
		}
		return e
	}
	if out == nil {
		return nil
	}
	return json.Unmarshal(raw, out)
}

type CreateQRIS struct {
	Amount    int            `json:"amount"`
	Rail      string         `json:"rail"`
	Reference string         `json:"reference"`
	ExpiresIn int            `json:"expires_in,omitempty"`
	ReturnURL string         `json:"return_url,omitempty"`
	Metadata  map[string]any `json:"metadata,omitempty"`
}

func (c *DoitClient) CreatePayment(ctx context.Context, idem string, in CreateQRIS) (*DoitPayment, error) {
	var p DoitPayment
	return &p, c.do(ctx, http.MethodPost, "/v1/payments", idem, in, &p)
}

func (c *DoitClient) GetPayment(ctx context.Context, id string) (*DoitPayment, error) {
	var p DoitPayment
	return &p, c.do(ctx, http.MethodGet, "/v1/payments/"+id, "", nil, &p)
}

// RegenerateQR issues a fresh dynamic QR (a QR younger than 30 s is returned unchanged).
func (c *DoitClient) RegenerateQR(ctx context.Context, id, idem string) (*DoitPayment, error) {
	var p DoitPayment
	return &p, c.do(ctx, http.MethodPost, "/v1/payments/"+id+"/regenerate-qr", idem, nil, &p)
}

func (c *DoitClient) Cancel(ctx context.Context, id string) error {
	return c.do(ctx, http.MethodPost, "/v1/payments/"+id+"/cancel", "cancel-"+id, nil, nil)
}

// ---------------- webhook signature ----------------

var errBadSignature = errors.New("invalid signature")

// VerifyDoitSignature checks "t=<unix>,v1=<hex>" against HMAC-SHA256(secret, t + "." + body).
func VerifyDoitSignature(header string, body []byte, secret string) error {
	if secret == "" || header == "" {
		return errBadSignature
	}
	var t string
	var sigs []string
	for _, part := range strings.Split(header, ",") {
		k, v, ok := strings.Cut(strings.TrimSpace(part), "=")
		if !ok {
			continue
		}
		switch k {
		case "t":
			t = v
		case "v1":
			sigs = append(sigs, v)
		}
	}
	if t == "" || len(sigs) == 0 {
		return errBadSignature
	}
	m := hmac.New(sha256.New, []byte(secret))
	m.Write([]byte(t + "."))
	m.Write(body)
	want := m.Sum(nil)
	for _, s := range sigs {
		got, err := hex.DecodeString(s)
		if err == nil && hmac.Equal(got, want) {
			return nil
		}
	}
	return errBadSignature
}

// SignDoit builds a PayBridge-Signature header (used by tests and the local webhook simulator).
func SignDoit(secret string, t int64, body []byte) string {
	m := hmac.New(sha256.New, []byte(secret))
	fmt.Fprintf(m, "%d.", t)
	m.Write(body)
	return fmt.Sprintf("t=%d,v1=%s", t, hex.EncodeToString(m.Sum(nil)))
}
