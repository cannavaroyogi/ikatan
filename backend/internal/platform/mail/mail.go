// Package mail sends transactional email via SMTP, or logs it in development.
package mail

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"fmt"
	"log/slog"
	"mime"
	"net/smtp"
	"strings"
	"time"
)

type Message struct {
	To      string `json:"to"`
	Subject string `json:"subject"`
	Body    string `json:"body"`           // plain-text part (always sent)
	HTML    string `json:"html,omitempty"` // optional rich part (multipart/alternative)
}

type Sender interface {
	Send(ctx context.Context, m Message) error
}

type LogSender struct{}

func (LogSender) Send(ctx context.Context, m Message) error {
	slog.InfoContext(ctx, "email (dev log)", "to", m.To, "subject", m.Subject, "body", m.Body, "html_bytes", len(m.HTML))
	return nil
}

type SMTPSender struct {
	Host, User, Pass, From string
	Port                   int
}

func (s SMTPSender) Send(_ context.Context, m Message) error {
	if strings.ContainsAny(m.To+m.Subject+s.From, "\r\n") {
		return fmt.Errorf("header injection rejected")
	}
	addr := fmt.Sprintf("%s:%d", s.Host, s.Port)
	var auth smtp.Auth
	if s.User != "" {
		auth = smtp.PlainAuth("", s.User, s.Pass, s.Host)
	}
	from := s.From
	if i := strings.Index(from, "<"); i >= 0 {
		from = strings.Trim(from[i:], "<>")
	}
	return smtp.SendMail(addr, auth, from, []string{m.To}, Build(s.From, from, m, time.Now()))
}

// Build renders an RFC 5322 message: text/plain, or multipart/alternative when HTML is set.
func Build(fromHeader, fromAddr string, m Message, now time.Time) []byte {
	var b strings.Builder
	domain := "localhost"
	if i := strings.LastIndex(fromAddr, "@"); i >= 0 {
		domain = fromAddr[i+1:]
	}
	b.WriteString("From: " + encodeFrom(fromHeader) + "\r\n")
	b.WriteString("To: " + m.To + "\r\n")
	b.WriteString("Subject: " + mime.QEncoding.Encode("UTF-8", m.Subject) + "\r\n")
	b.WriteString("Date: " + now.Format(time.RFC1123Z) + "\r\n")
	b.WriteString("Message-ID: <" + randHex(16) + "@" + domain + ">\r\n")
	b.WriteString("MIME-Version: 1.0\r\n")
	if m.HTML == "" {
		b.WriteString("Content-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n")
		b.WriteString(b64Lines(m.Body))
		return []byte(b.String())
	}
	bd := "=_ikatan_" + randHex(12)
	b.WriteString("Content-Type: multipart/alternative; boundary=\"" + bd + "\"\r\n\r\n")
	b.WriteString("--" + bd + "\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n")
	b.WriteString(b64Lines(m.Body))
	b.WriteString("--" + bd + "\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n")
	b.WriteString(b64Lines(m.HTML))
	b.WriteString("--" + bd + "--\r\n")
	return []byte(b.String())
}

// encodeFrom Q-encodes a non-ASCII display name in `Name <addr>`.
func encodeFrom(f string) string {
	i := strings.Index(f, "<")
	if i <= 0 {
		return f
	}
	name := strings.Trim(strings.TrimSpace(f[:i]), `"`)
	if name == "" {
		return f[i:]
	}
	enc := mime.QEncoding.Encode("UTF-8", name)
	if enc == name && strings.ContainsAny(name, `()<>[]:;@\,."`) {
		enc = `"` + name + `"`
	}
	return enc + " " + f[i:]
}

func b64Lines(s string) string {
	e := base64.StdEncoding.EncodeToString([]byte(s))
	var b strings.Builder
	for len(e) > 76 {
		b.WriteString(e[:76] + "\r\n")
		e = e[76:]
	}
	b.WriteString(e + "\r\n")
	return b.String()
}

func randHex(n int) string {
	buf := make([]byte, n)
	_, _ = rand.Read(buf)
	return hex.EncodeToString(buf)
}
