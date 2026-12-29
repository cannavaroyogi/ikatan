# Plan — ikatan.live: Platform Undangan Pernikahan Digital
 
> **Brand:** Ikatan.live (dulu ikatan.id; domain itu dimiliki pihak lain)
> **Domain produksi:** `ikatan.live` (aktif sejak 26 Des 2026)
> **Domain development (VM):** `ikatan.goylearncloud.xyz` (kini redirect 301 ke `ikatan.live`)
> Mockup (canvas desain): https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj
 
---
 
## 1. Ringkasan produk
 
Platform untuk membuat, mengelola, dan menyebarkan undangan pernikahan digital lewat satu tautan. Pasangan memilih tema, mengisi data, membayar sekali, lalu mengirim tautan personal ke tamu (misalnya lewat WhatsApp). Tamu bisa melihat undangan, RSVP, menulis ucapan, membuka peta lokasi, dan melihat info amplop digital.
 
**Tagline hero:** "Bikin undangan sekarang se-sat-set ini loh!!!"
 
### Target pengguna
- **Pasangan / keluarga** yang ingin undangan cantik tanpa desainer.
- **Tamu** yang membuka undangan dari HP (mobile-first).
 
---
 
## 2. Referensi mockup
 
| Layar | Link artboard | Catatan |
|---|---|---|
| Landing page & paket harga | [Main](https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj#artboard-Main) | Hero, cara kerja, fitur, harga, FAQ |
| Dashboard editor | [Dashboard](https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj#artboard-Dashboard) | Form + pratinjau langsung, kuota revisi, upgrade |
| Undangan tamu (mobile) | [Invitation](https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj#artboard-Invitation) | Sampul, mempelai, acara, galeri, RSVP, amplop, ucapan |
 
### Template — Klasik (Basic & Premium)
 
| # | Tema | Mockup |
|---|---|---|
| 01 | Sage Botanical | [Tema01Sage](https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj#artboard-Tema01Sage) |
| 02 | Jawa Klasik | [Tema02Jawa](https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj#artboard-Tema02Jawa) |
| 03 | Minimalis Monokrom | [Tema03Monokrom](https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj#artboard-Tema03Monokrom) |
| 04 | Floral Blush | [Tema04Blush](https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj#artboard-Tema04Blush) |
| 05 | Royal Navy & Gold | [Tema05Royal](https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj#artboard-Tema05Royal) |
| 06 | Rustic Kraft | [Tema06Rustic](https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj#artboard-Tema06Rustic) |
| 07 | Tropis Bali | [Tema07Bali](https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj#artboard-Tema07Bali) |
| 08 | Islami Elegan | [Tema08Islami](https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj#artboard-Tema08Islami) |
| 09 | Boho Terracotta | [Tema09Terracotta](https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj#artboard-Tema09Terracotta) |
| 10 | Midnight Celestial | [Tema10Celestial](https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj#artboard-Tema10Celestial) |
 
### Template — Eksklusif Premium (animasi)
 
| # | Tema | Jenis | Mockup |
|---|---|---|---|
| 11 | Dimensi 3D | 3D: kartu berlapis + cincin berputar | [Tema11Dimensi](https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj#artboard-Tema11Dimensi) |
| 12 | Pixel Animasi | Pixel: sprite mempelai, awan, hati | [Tema12Pixel](https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj#artboard-Tema12Pixel) |
| 13 | Kubus 3D | 3D: kubus berputar berisi detail acara | [Tema13Kubus](https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj#artboard-Tema13Kubus) |
| 14 | Pixel Arcade | Pixel: HUD arcade, kastil, kembang api | [Tema14Arcade](https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj#artboard-Tema14Arcade) |
| 15 | Journey Map 3D | 3D interaktif: peta perjalanan + karakter pemain | [Tema15Journey](https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj#play-Tema15Journey) |
 
---
 
## 3. Paket & aturan bisnis
 
| | **Basic** | **Premium** |
|---|---|---|
| Harga (sekali bayar / undangan) | **Rp25.000** | **Rp75.000** |
| Revisi setelah terbit | Maks. **3x** *(asumsi, bisa diubah lewat config)* | **Tanpa batas** |
| Tema klasik (01–10) | ✓ | ✓ |
| Tema animasi 3D & pixel (11–15) | ✗ (terkunci) | ✓ |
| RSVP, peta, ucapan, amplop digital, nama tamu personal | ✓ | ✓ |
| Masa aktif | 3 bulan setelah tanggal acara | 3 bulan setelah tanggal acara |
| Upgrade Basic → Premium | Bayar selisih **Rp50.000** | — |
 
### Definisi revisi
- **1 revisi = 1 kali menerbitkan ulang** undangan yang sudah aktif (`publish` setelah publish pertama).
- Edit draf, ganti isian, dan pratinjau **tidak** mengurangi kuota.
- Publish pertama setelah pembayaran **tidak** dihitung sebagai revisi.
- Kuota habis → tombol terbit terkunci, muncul CTA upgrade (lihat [Dashboard](https://claude.ai/artifact/BK1cSpxzGUhsnDZmNVr6Yj#artboard-Dashboard)).
 
### Gating tema premium
- Tabel `templates` punya kolom `tier` (`classic` | `premium`).
- Undangan Basic **boleh pratinjau** tema premium (dengan watermark "Premium"), tapi **tidak boleh publish** dengan tema premium.
- Validasi wajib di **backend** (bukan hanya UI): `403 TEMPLATE_REQUIRES_PREMIUM`.
 
---
 
## 4. Fitur
 
### 4.1 Untuk pasangan (dashboard)
- Daftar / masuk (email + OTP, atau Google OAuth).
- Buat undangan → pilih tema → isi data mempelai, orang tua, acara (akad/resepsi), lokasi + Google Maps link, galeri foto, musik latar, cerita perjalanan (untuk tema Journey Map), info amplop digital.
- Pratinjau langsung (mobile frame).
- Pembayaran (VA, QRIS, e-wallet) → undangan aktif.
- Kuota revisi & upgrade paket.
- **Daftar tamu**: impor CSV / tambah manual → generate tautan personal per tamu → tombol "Kirim via WhatsApp" (deep link `wa.me` dengan teks template).
- Rekap RSVP & ucapan (moderasi: sembunyikan/hapus ucapan).
- Ekspor rekap RSVP ke CSV.
 
### 4.2 Untuk tamu (halaman undangan)
- Sampul dengan nama tamu personal + tombol "Buka undangan".
- Hitung mundur, data mempelai, jadwal, peta, simpan ke kalender (.ics).
- Galeri, musik (autoplay setelah interaksi pertama).
- RSVP (hadir/tidak + jumlah tamu), buku ucapan.
- Amplop digital (salin nomor rekening).
 
### 4.3 Admin internal
- Kelola template (tambah, nonaktifkan, set tier).
- Lihat transaksi, refund manual, audit log.
- Moderasi konten yang dilaporkan.
 
---
 
## 5. Arsitektur teknis
 
```
[Browser / HP tamu]
       │ HTTPS
   [CDN + WAF]  ── cache halaman undangan publik & aset
       │
 [Ingress / Reverse proxy (Traefik/Nginx)]
       │
 ┌─────┴───────────────┐
 │  Frontend (Next.js) │  dashboard + render undangan (SSR/ISR)
 └─────┬───────────────┘
       │ REST/JSON
 ┌─────┴───────────────┐
 │  API (Go)           │  auth, invitations, publish, payments, rsvp
 └──┬───────┬──────┬───┘
    │       │      │
 [PostgreSQL] [Redis]  [Object storage (OSS/S3) + CDN]
                 │
           [Worker (Go)]  image processing, kirim email, expiry job
```
 
### Stack
- **Backend:** Go 1.23+, router `chi` (atau Fiber), `pgx` + `sqlc` untuk query type-safe, `golang-migrate` untuk migrasi.
- **Database:** PostgreSQL 16.
- **Cache / rate limit / session:** Redis.
- **Queue:** Redis Streams atau asynq (job image resize, email, expiry).
- **Storage:** Object storage (Alibaba OSS / S3-compatible) + CDN, upload via **presigned URL**.
- **Frontend:** Next.js (dashboard + SSR halaman undangan), tema = komponen React terpisah per template.
- **Payment gateway:** **ditunda**, diintegrasikan di fase akhir (lihat §10). Selama development pakai **mock payment** (lihat §8.4).
- **Deploy:** container, CI/CD Jenkins atau GitHub Actions. Lihat §5.1 untuk lingkungan.
- **Observability:** Prometheus + Grafana, log terstruktur (`slog`) ke ELK/Loki, tracing OpenTelemetry.
 
### 5.1 Lingkungan
 
| Lingkungan | Domain | Infrastruktur | Catatan |
|---|---|---|---|
| **Development** | `ikatan.goylearncloud.xyz` | 1 VM (Docker Compose atau K3s single-node) | Mock payment aktif, data dummy |
| **Staging** *(opsional)* | `staging.ikatan.live` | Sama seperti produksi, skala kecil | Diaktifkan saat payment gateway mulai diintegrasikan |
| **Produksi** | `ikatan.live` | Kubernetes (K3s / ACK) + CDN + WAF | Mock payment **dimatikan paksa** |
 
- Konfigurasi per lingkungan lewat env var: `APP_ENV`, `APP_BASE_URL`, `PAYMENT_PROVIDER` (`mock` | nanti nama gateway).
- Tautan undangan dibentuk dari `APP_BASE_URL`, jadi `https://ikatan.goylearncloud.xyz/i/{slug}` di dev dan `https://ikatan.live/i/{slug}` di produksi, tanpa ubah kode.
- VM dev: TLS via Let's Encrypt (Traefik/Caddy), firewall hanya buka 80/443 (+ SSH dari IP tertentu), DB & Redis tidak terekspos.
- Dev diberi `X-Robots-Tag: noindex` di seluruh situs dan (opsional) basic auth / allowlist IP agar tidak diakses publik.
 
### 5.2 Struktur project Go (usulan)
 
```
/cmd
  /api        main.go
  /worker     main.go
/internal
  /auth       otp, oauth, session, middleware
  /invitation service, handler, repository
  /template   gating tier
  /publish    logika kuota revisi (transaksional)
  /payment    interface Provider; mock (dev) & gateway (nanti)
  /guest      daftar tamu, token tautan personal
  /rsvp       rsvp + ucapan
  /upload     presigned URL, validasi
  /platform   config, db, redis, logger, ratelimit
/migrations
/sqlc
```
 
---
 
## 6. Model data (inti)
 
```sql
users(id, email, name, auth_provider, created_at)
 
packages(code PK, name, price_idr, revision_limit NULL)  -- basic: 25000, 3 | premium: 75000, NULL
 
templates(id, slug, name, tier CHECK (tier IN ('classic','premium')), is_active)
 
invitations(
  id UUID PK, owner_id FK users, slug UNIQUE, template_id FK,
  package_code FK packages, status ('draft','active','expired'),
  revisions_used INT DEFAULT 0, published_version INT,
  event_date DATE, expires_at TIMESTAMPTZ, created_at, updated_at
)
 
invitation_drafts(invitation_id PK, content JSONB, updated_at)       -- data yang sedang diedit
invitation_versions(invitation_id, version, content JSONB, published_at) -- snapshot tiap publish
 
guests(id, invitation_id, name, phone NULL, token_hash, created_at)
rsvps(id, invitation_id, guest_id NULL, attending BOOL, pax INT, created_at)
wishes(id, invitation_id, guest_id NULL, name, message, is_hidden, created_at)
 
orders(id, invitation_id, type ('new','upgrade'), amount_idr, status, gateway, gateway_ref UNIQUE, paid_at)
audit_logs(id, actor_id, action, target, ip, user_agent, meta JSONB, created_at)
```
 
---
 
## 7. API (ringkas)
 
| Method | Endpoint | Keterangan |
|---|---|---|
| POST | `/v1/auth/otp/request` · `/v1/auth/otp/verify` | Login email OTP |
| GET/POST | `/v1/invitations` | List / buat undangan (draft) |
| GET/PATCH | `/v1/invitations/{id}/draft` | Ambil / simpan draf |
| PUT | `/v1/invitations/{id}/template` | Ganti tema (cek tier) |
| POST | `/v1/invitations/{id}/publish` | Terbitkan (cek pembayaran + kuota) |
| POST | `/v1/invitations/{id}/orders` | Buat order (new / upgrade) |
| POST | `/v1/webhooks/payment/{gateway}` | Callback payment gateway *(fase akhir)* |
| POST | `/v1/dev/orders/{id}/mark-paid` | **Hanya dev**: simulasi pembayaran sukses |
| POST | `/v1/invitations/{id}/uploads` | Minta presigned URL upload foto |
| GET/POST | `/v1/invitations/{id}/guests` | Daftar tamu, generate tautan |
| GET | `/v1/invitations/{id}/rsvps` · `/wishes` | Rekap (pemilik saja) |
| GET | `/i/{slug}?g={token}` | Halaman undangan publik |
| POST | `/v1/public/{slug}/rsvp` · `/wishes` | Dari tamu (rate-limited) |
 
### Logika publish (transaksional)
 
```go
func (s *Service) Publish(ctx context.Context, userID, invID uuid.UUID) error {
    return s.db.WithTx(ctx, func(tx pgx.Tx) error {
        inv, err := s.repo.GetForUpdate(ctx, tx, invID) // SELECT ... FOR UPDATE
        if err != nil { return err }
        if inv.OwnerID != userID { return ErrNotFound }           // anti-IDOR, jangan bocorkan eksistensi
        if !inv.IsPaid() { return ErrPaymentRequired }            // 402
        pkg := s.pkgs[inv.PackageCode]
        tpl := s.tpls[inv.TemplateID]
        if tpl.Tier == "premium" && pkg.Code != "premium" { return ErrTemplateRequiresPremium } // 403
        isRevision := inv.PublishedVersion > 0
        if isRevision && pkg.RevisionLimit != nil && inv.RevisionsUsed >= *pkg.RevisionLimit {
            return ErrRevisionQuotaExceeded                        // 409
        }
        draft, err := s.repo.GetDraft(ctx, tx, invID)
        if err != nil { return err }
        if err := validateContent(draft); err != nil { return err } // validasi ulang server-side
        if err := s.repo.InsertVersion(ctx, tx, invID, inv.PublishedVersion+1, draft); err != nil { return err }
        return s.repo.MarkPublished(ctx, tx, invID, isRevision)    // version++, revisions_used++ jika revisi
    })
}
```
 
`SELECT ... FOR UPDATE` mencegah *race condition* (klik publish berkali-kali bersamaan menembus kuota).
 
---
 
## 8. Keamanan
 
### 8.1 Autentikasi & sesi
- Login **email OTP** (6 digit, berlaku 5 menit, maks. 5 percobaan, hash OTP di Redis) dan/atau Google OAuth (PKCE + validasi `state`).
- Sesi: cookie `HttpOnly; Secure; SameSite=Lax`, ID sesi acak 256-bit disimpan di Redis, rotasi saat login, idle timeout 7 hari.
- Proteksi **CSRF**: token double-submit untuk semua request yang mengubah data dari dashboard.
- Logout menghapus sesi di server, bukan hanya cookie.
 
### 8.2 Otorisasi (anti-IDOR)
- Setiap query undangan selalu difilter `owner_id = current_user` di layer repository.
- ID undangan memakai **UUID**, bukan integer berurutan.
- Akses milik orang lain → balas `404` (bukan `403`) agar tidak membocorkan keberadaan data.
- Gating paket (kuota revisi, tier tema) hanya diputuskan di backend.
 
### 8.3 Tautan tamu
- Tautan personal: `/i/{slug}?g={token}`, token acak 128-bit, yang disimpan di DB **hanya hash-nya (SHA-256)**.
- Token hanya untuk personalisasi nama & mengikat RSVP. Undangan tetap bisa dibuka tanpa token (nama tamu umum).
- Opsi **undangan privat** (Premium): tanpa token valid tampil halaman "Undangan ini khusus tamu terdaftar".
- Halaman undangan diberi `X-Robots-Tag: noindex` secara default (opsional bisa dibuka).
 
### 8.4 Pembayaran
 
**Saat ini (development):** payment gateway **ditunda**. Alur order tetap dibangun lengkap, tapi pembayaran disimulasikan oleh `MockProvider`:
- Endpoint `POST /v1/dev/orders/{id}/mark-paid` hanya didaftarkan ke router bila `APP_ENV=development` **dan** `PAYMENT_PROVIDER=mock`.
- Aplikasi **menolak start** (fail fast) bila `APP_ENV=production` tapi `PAYMENT_PROVIDER=mock`.
- Desain `payment.Provider` sebagai interface (`CreateCharge`, `VerifyWebhook`, `GetStatus`), sehingga gateway asli nanti cukup jadi implementasi baru tanpa mengubah logika order/publish.
 
**Saat gateway diintegrasikan (fase akhir)**, aturan berikut wajib:
- **Harga tidak pernah dikirim dari client.** Server menghitung nominal dari tabel `packages` (dan selisih untuk upgrade).
- Webhook **wajib diverifikasi**: signature dari gateway (contoh Midtrans `signature_key` SHA-512, Xendit `x-callback-token`), lalu **cek ulang status transaksi** ke API gateway sebelum mengaktifkan undangan.
- **Idempoten**: `gateway_ref` UNIQUE + status transisi satu arah (`pending → paid`), sehingga webhook ganda tidak mengaktifkan dua kali.
- Endpoint webhook dibatasi ke IP allowlist gateway (bila disediakan) dan tidak memakai sesi/CSRF.
- Platform **tidak pernah menyimpan data kartu**, semuanya ditangani gateway.
 
### 8.5 Input, konten & XSS
- Semua isian (nama, ucapan, cerita) di-*escape* saat render (React default). **Larang** `dangerouslySetInnerHTML` untuk konten user.
- Jika perlu teks kaya (rich text): sanitasi server-side dengan `bluemonday` (allowlist ketat).
- Validasi panjang & format di server (`go-playground/validator`): nama ≤ 60 karakter, ucapan ≤ 500, URL peta harus domain `google.com/maps` / `maps.app.goo.gl`.
- Ucapan tamu: filter kata kasar + tombol sembunyikan oleh pemilik + rate limit.
- **Content Security Policy** ketat untuk halaman undangan: `default-src 'self'; img-src 'self' <cdn>; media-src <cdn>; frame-src https://www.google.com; script-src 'self' 'nonce-…'`, plus `frame-ancestors 'none'`.
- Header: `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` minimal.
 
### 8.6 Upload file
- Upload langsung ke object storage via **presigned URL** (berlaku 5 menit, `Content-Type` & ukuran dikunci).
- Hanya JPEG/PNG/WebP (foto) dan MP3/M4A (musik). Cek **magic bytes** di worker, bukan hanya ekstensi.
- Batas ukuran: foto ≤ 5 MB, musik ≤ 10 MB, jumlah foto per undangan dibatasi.
- Worker melakukan **re-encode** gambar (menghapus EXIF/GPS dan payload tersembunyi), membuat thumbnail WebP.
- Bucket **privat**, publik hanya via CDN dengan path acak (UUID). Tidak ada listing bucket.
 
### 8.7 Rate limiting & anti-abuse
- Redis token bucket per IP & per user:
  - OTP request: 3/menit, 10/jam per email.
  - RSVP & ucapan: 5/menit per IP per undangan.
  - API dashboard: 60/menit per user.
- CAPTCHA ringan (Turnstile/hCaptcha) di form ucapan bila terdeteksi lonjakan.
- WAF di depan (aturan OWASP CRS) + proteksi DDoS dari CDN.
- Slug undangan acak/cukup panjang untuk mencegah enumerasi (misal `rani-dimas-7k2p`).
 
### 8.8 Data pribadi (UU PDP No. 27/2022)
- Kumpulkan data **seminimal mungkin**; nomor HP tamu opsional.
- Nomor rekening di amplop digital = data yang dipublikasikan pemilik sendiri. Tampilkan peringatan sebelum diaktifkan.
- **Retensi**: undangan, daftar tamu, RSVP & foto otomatis dihapus/anonimisasi **X hari** setelah `expires_at` (job worker).
- Fitur **hapus akun & data** dan **ekspor data** untuk pemilik.
- Kebijakan privasi & syarat layanan jelas, persetujuan saat daftar.
- Enkripsi at-rest (disk/DB/bucket) dan in-transit (TLS 1.2+).
 
### 8.9 Infrastruktur & operasional
- Secret (DB, API key gateway) di secret manager / K8s Secret terenkripsi, **tidak di repo**; rotasi berkala.
- DB tidak terekspos publik, akses via private network; user DB aplikasi dengan hak minimum.
- Container non-root, image minimal (distroless), scan CVE di CI (Trivy), `govulncheck` + `gosec` di pipeline.
- Dependency update otomatis (Renovate/Dependabot).
- **Audit log** untuk aksi sensitif: login, publish, ganti paket, refund, hapus data.
- Backup PostgreSQL harian + PITR, uji restore berkala.
- Alert: lonjakan 4xx/5xx, kegagalan webhook, rate limit tinggi.
 
### 8.10 Checklist uji keamanan sebelum rilis
- [ ] IDOR: user A tidak bisa baca/ubah undangan, tamu, RSVP milik user B.
- [ ] Publish paralel (race) tidak menembus kuota revisi.
- [ ] Basic tidak bisa publish tema premium via API langsung.
- [ ] Manipulasi nominal order dari client ditolak.
- [ ] Webhook palsu / signature salah ditolak; webhook ganda idempoten.
- [ ] XSS di nama, ucapan, cerita, URL peta tidak tereksekusi.
- [ ] Upload file berbahaya (SVG/HTML berekstensi .jpg) ditolak.
- [ ] Brute force OTP terblokir.
- [ ] Header keamanan & CSP aktif (cek dengan securityheaders / ZAP baseline).
- [ ] Endpoint mock payment (`/v1/dev/...`) tidak ada di build produksi; app gagal start bila `production` + `mock`.
 
---
 
## 9. Performa & UX
 
- Halaman undangan di-cache di CDN (ISR), invalidasi saat publish. Target LCP < 2,5 dtk di 4G.
- Animasi tema premium memakai **CSS saja** (transform/opacity), menghormati `prefers-reduced-motion` (animasi dimatikan, konten tetap lengkap).
- Font di-*subset* & `font-display: swap`; gambar WebP responsif.
- Aksesibilitas: kontras ≥ 4.5:1, target sentuh ≥ 44px, tombol asli (bukan div), label form.
 
---
 
## 10. Roadmap
 
| Fase | Durasi (estimasi) | Isi |
|---|---|---|
| **0. Fondasi** | 1 minggu | Repo, CI/CD, skeleton Go (chi, pgx, sqlc), migrasi DB, auth OTP, deploy ke VM dev `ikatan.goylearncloud.xyz` |
| **1. MVP Editor** | 2 minggu | CRUD undangan, draf, pratinjau, 3 tema klasik pertama, upload foto |
| **2. Order (mock) & publish** | 1 minggu | Order + `MockProvider`, logika publish & kuota revisi, upgrade paket |
| **3. Fitur tamu** | 1–2 minggu | Halaman undangan publik, tautan personal, RSVP, ucapan, kirim via WhatsApp |
| **4. Tema lengkap** | 2 minggu | Sisa temklasik (10) + tema premium 3D/pixel (5), gating tier |
| **5. Hardening** | 1 minggu | Checklist keamanan §8.10, load test, monitoring, kebijakan privasi |
| **6. Payment gateway** | 1–2 minggu | Pilih gateway, implementasi `Provider` asli + webhook, uji di staging |
| **7. Rilis produksi** | — | Domain `ikatan.live`, CDN + WAF, mock dimatikan, beta |
| **Setelah rilis** | — | Galeri tema dengan gembok premium, analitik kunjungan, custom domain, multi-bahasa |
 
---
 
## 11. Keputusan yang masih terbuka
 
- Batas revisi Basic final (saat ini diasumsikan **3x**).
- Biaya upgrade: selisih penuh (Rp50.000) atau harga tetap yang lebih murah?
- Payment gateway: Midtrans vs Xendit (diputuskan di fase 6).
- Masa aktif undangan & periode retensi data setelah kedaluwarsa.
 
