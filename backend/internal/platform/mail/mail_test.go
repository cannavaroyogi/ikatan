package mail

import (
	"bytes"
	"encoding/base64"
	"io"
	"mime"
	"mime/multipart"
	"net/mail"
	"strings"
	"testing"
	"time"
)

func TestBuildOTPMultipart(t *testing.T) {
	m := OTPMessage("tamu@example.com", "123456", "https://ikatan.example", 5)
	raw := Build("Ikatan.live <noreply@ikatan.example>", "noreply@ikatan.example", m, time.Unix(0, 0))
	msg, err := mail.ReadMessage(bytes.NewReader(raw))
	if err != nil {
		t.Fatal(err)
	}
	from, err := mail.ParseAddress(msg.Header.Get("From"))
	if err != nil || from.Name != "Ikatan.live" || from.Address != "noreply@ikatan.example" {
		t.Fatalf("from = %+v, %v", from, err)
	}
	subj, _ := new(mime.WordDecoder).DecodeHeader(msg.Header.Get("Subject"))
	if !strings.HasPrefix(subj, "123456") {
		t.Fatalf("subject = %q", subj)
	}
	mt, params, _ := mime.ParseMediaType(msg.Header.Get("Content-Type"))
	if mt != "multipart/alternative" {
		t.Fatalf("type = %s", mt)
	}
	r := multipart.NewReader(msg.Body, params["boundary"])
	var types []string
	for {
		p, err := r.NextPart()
		if err == io.EOF {
			break
		}
		if err != nil {
			t.Fatal(err)
		}
		b, _ := io.ReadAll(base64.NewDecoder(base64.StdEncoding, p))
		types = append(types, p.Header.Get("Content-Type"))
		if !strings.Contains(string(b), "6") || (strings.HasPrefix(p.Header.Get("Content-Type"), "text/html") && !strings.Contains(string(b), "https://ikatan.example/masuk")) {
			t.Fatalf("part %s missing content", p.Header.Get("Content-Type"))
		}
	}
	if len(types) != 2 || !strings.HasPrefix(types[0], "text/plain") || !strings.HasPrefix(types[1], "text/html") {
		t.Fatalf("parts = %v", types)
	}
}
