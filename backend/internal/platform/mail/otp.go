package mail

import (
	"bytes"
	"html/template"
	"strconv"
	"strings"
)

// OTPMessage builds the sign-in code email (plain text + branded HTML).
// The HTML is table-based with inline styles so it renders in Gmail, Outlook and Apple Mail.
func OTPMessage(to, code, baseURL string, minutes int) Message {
	digits := strings.Split(code, "")
	data := map[string]any{"Code": code, "Digits": digits, "URL": strings.TrimRight(baseURL, "/") + "/masuk", "Home": baseURL, "Minutes": minutes}
	var h bytes.Buffer
	if err := otpTpl.Execute(&h, data); err != nil {
		h.Reset()
	}
	text := "Kode masuk Ikatan.live Anda:\n\n    " + code + "\n\n" +
		"Berlaku " + strconv.Itoa(minutes) + " menit. Jangan bagikan kode ini kepada siapa pun — tim Ikatan.live tidak akan pernah memintanya.\n" +
		"Abaikan email ini jika Anda tidak sedang masuk.\n\n— Ikatan.live\n" + baseURL + "\n"
	return Message{To: to, Subject: code + " adalah kode masuk Ikatan.live Anda", Body: text, HTML: h.String()}
}

var otpTpl = template.Must(template.New("otp").Parse(`<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<title>Kode masuk Ikatan.live</title></head>
<body style="margin:0;padding:0;background:#F4F1EB;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#F4F1EB;">Kode masuk Anda {{.Code}} · berlaku {{.Minutes}} menit.&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F4F1EB;">
<tr><td align="center" style="padding:36px 14px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
    <!-- wordmark -->
    <tr><td align="center" style="padding:0 0 20px;font-family:Georgia,'Times New Roman',serif;font-size:26px;color:#2F4A3A;letter-spacing:.5px;">
      <span style="color:#D9B77E;">&#10086;</span>&nbsp;<i>Ikatan</i><span style="color:#B07A1E;">.live</span>
    </td></tr>
    <!-- card -->
    <tr><td style="background:#FFFFFF;border:1px solid #ECE6DC;border-radius:18px;overflow:hidden;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td style="height:6px;line-height:6px;font-size:0;background:#2F4A3A;background-image:linear-gradient(90deg,#2F4A3A,#4E6B57 45%,#D9B77E);">&nbsp;</td></tr>
        <tr><td align="center" style="padding:34px 28px 6px;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.3;color:#1F2A24;">
          Kode masuk Anda
        </td></tr>
        <tr><td align="center" style="padding:0 32px 24px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#4A5650;">
          Masukkan kode berikut untuk melanjutkan menyiapkan undangan pernikahan Anda.
        </td></tr>
        <!-- code -->
        <tr><td align="center" style="padding:0 16px 10px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
            {{range $i, $d := .Digits}}{{if eq $i 3}}<td style="width:12px;font-size:0;">&nbsp;</td>{{end}}<td style="padding:0 3px;"><div style="width:44px;height:56px;line-height:56px;text-align:center;background:#FBF8F3;border:1px solid #D9B77E;border-radius:12px;font-family:'SFMono-Regular',Menlo,Consolas,'Courier New',monospace;font-size:28px;font-weight:700;color:#2F4A3A;">{{$d}}</div></td>{{end}}
          </tr></table>
        </td></tr>
        <tr><td align="center" style="padding:6px 24px 26px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:13px;color:#6B6F6C;">
          Berlaku <b style="color:#1F2A24;">{{.Minutes}} menit</b> &nbsp;·&nbsp; hanya bisa dipakai sekali
        </td></tr>
        <!-- button -->
        <tr><td align="center" style="padding:0 24px 30px;">
          <a href="{{.URL}}" style="display:inline-block;background:#2F4A3A;color:#FFFFFF;text-decoration:none;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;padding:13px 28px;border-radius:999px;">Buka halaman masuk</a>
        </td></tr>
        <!-- warning -->
        <tr><td style="padding:0 24px 28px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            <td style="background:#F6EBD3;border-radius:12px;padding:14px 16px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:13px;line-height:1.55;color:#6B4A12;">
              <b>Jaga kerahasiaan kode ini.</b> Tim Ikatan.live tidak akan pernah meminta kode Anda. Jika Anda tidak sedang mencoba masuk, abaikan saja email ini — akun Anda tetap aman.
            </td></tr></table>
        </td></tr>
      </table>
    </td></tr>
    <!-- footer -->
    <tr><td align="center" style="padding:22px 20px 0;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#8A8D89;">
      Dikirim otomatis oleh <a href="{{.Home}}" style="color:#6B4A12;text-decoration:none;">Ikatan.live</a> · undangan pernikahan digital<br>
      Email ini tidak perlu dibalas.
    </td></tr>
  </table>
</td></tr></table>
</body></html>`))
