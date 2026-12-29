# Ikatan.live — undangan pernikahan digital

Implementasi `plan.md`: Go API + worker, Next.js 16 (App Router), PostgreSQL 16, Redis 7, penyimpanan media lokal/S3. Live: **https://ikatan.live** (K3s, namespace `ikatan`; domain lama `ikatan.goylearncloud.xyz` redirect 301 ke sini).

Status pengerjaan, keputusan desain & backlog: lihat **[PROGRESS.md](PROGRESS.md)**.

```
backend/   Go 1.24 — cmd/api, cmd/worker, cmd/devstack, internal/* (auth, invitation, payment, guest, rsvp, upload, admin, account, orderform, jobs)
web/       Next.js 16 + React 19 — landing, /masuk, /dashboard, editor, /i/[slug], /tema/[slug], /formulir/[token], /admin
deploy/k8s Manifest K3s + deploy.sh
```

## Menjalankan lokal

```bash
# 1) Postgres + Redis embedded (tanpa Docker): port 55432 / 56379
cd backend && go run ./cmd/devstack

# 2) API + worker (terminal lain)
export APP_ENV=development APP_BASE_URL=http://localhost:3000 HTTP_ADDR=127.0.0.1:8080 \
  DATABASE_URL='postgres://ikatan:ikatan@127.0.0.1:55432/ikatan?sslmode=disable' \
  REDIS_URL=redis://127.0.0.1:56379/0 PAYMENT_PROVIDER=mock STORAGE_DRIVER=local STORAGE_LOCAL_DIR=./data \
  ADMIN_EMAILS=you@example.com
go run ./cmd/api    # migrasi otomatis saat start
go run ./cmd/worker

# 3) Web
cd web && npm install && npm run dev   # /v1 & /media di-proxy ke API_INTERNAL_URL (default http://127.0.0.1:8080)
```

Di `APP_ENV=development` kode OTP ikut dikembalikan di respons (tombol "Isi otomatis" di /masuk) dan pembayaran memakai mock ("Simulasikan bayar"). `APP_ENV=production` + `PAYMENT_PROVIDER=mock` → API menolak start.

Tes integrasi (Postgres embedded + miniredis): `cd backend && go test ./internal/app/ -count=1` — CSRF, brute-force OTP, IDOR (404), aturan bayar/terbit/kuota revisi, publish paralel tidak menembus kuota, validasi URL Maps, token tamu, rate limit, unggahan file palsu, admin tersembunyi, alur formulir Shopee (kode aktivasi, kunci, akses admin terbatas).

## Variabel lingkungan utama

| Var | Keterangan |
| --- | --- |
| `APP_ENV` | `development` / `production` (production: noindex dimatikan untuk landing, mock ditolak) |
| `APP_BASE_URL` | URL publik, dipakai untuk tautan tamu |
| `DATABASE_URL`, `REDIS_URL` | koneksi data |
| `GUEST_TOKEN_SECRET` | ≥32 byte di luar dev — HMAC token tautan tamu |
| `COOKIE_SECURE` | wajib `true` di luar dev |
| `CLIENT_IP_HEADER` | mis. `CF-Connecting-IP` di belakang Cloudflare |
| `PAYMENT_PROVIDER` | `mock` (dev) |
| `STORAGE_DRIVER` | `local` (`STORAGE_LOCAL_DIR`) atau `s3` (`S3_*`) |
| `ADMIN_EMAILS` | daftar email admin, dipisah koma (mis. `a@contoh.com,b@contoh.com`). Satu-satunya sumber status admin: email yang dihapus dari daftar langsung kehilangan akses admin setelah API di-restart |
| `BASIC_REVISION_LIMIT`, `RETENTION_DAYS` | default 3 dan 30 |
| `GOOGLE_CLIENT_ID/SECRET` | opsional, mengaktifkan tombol Google |
| `SMTP_*` | opsional; tanpa SMTP email OTP hanya di-log |

## Deploy ke K3s

Image dibangun tanpa Docker memakai `crane` (layer di atas `distroless/static:nonroot` dan `node:22-bookworm-slim`) lalu di-push ke registry lokal `localhost:5055`:

```bash
TAG=$(date +%Y%m%d%H%M%S)
# backend
(cd backend && CGO_ENABLED=0 go build -trimpath -ldflags='-s -w' -o /tmp/img/be/app/ ./cmd/api ./cmd/worker)
tar -C /tmp/img/be --owner=0 --group=0 -cf /tmp/img/be.tar app
crane append --insecure -b gcr.io/distroless/static-debian12:nonroot -f /tmp/img/be.tar -t localhost:5055/ikatan-backend:$TAG
crane mutate --insecure localhost:5055/ikatan-backend:$TAG --entrypoint=/app/api --user=65532:65532 -t localhost:5055/ikatan-backend:$TAG
# web (rewrite /v1 di-bake saat build → pakai nama service cluster)
(cd web && API_INTERNAL_URL=http://ikatan-api:8080 npx next build)
mkdir -p /tmp/img/web/app/.next && cp -r web/.next/standalone/. web/public /tmp/img/web/app/ && cp -r web/.next/static /tmp/img/web/app/.next/
tar -C /tmp/img/web --owner=0 --group=0 -cf /tmp/img/web.tar app
crane append --insecure -b node:22-bookworm-slim -f /tmp/img/web.tar -t localhost:5055/ikatan-web:$TAG
crane mutate --insecure localhost:5055/ikatan-web:$TAG --entrypoint=node,server.js --workdir=/app --user=1000:1000 \
  --env NODE_ENV=production --env HOSTNAME=0.0.0.0 --env PORT=3000 -t localhost:5055/ikatan-web:$TAG

TAG=$TAG ADMIN_EMAILS=you@example.com deploy/k8s/deploy.sh
```

`deploy.sh` membuat namespace `ikatan`, sertifikat origin self-signed `ikatan-tls` (Cloudflare mode *Full*; ganti dengan Cloudflare Origin CA untuk *Full (strict)*), secret acak (`POSTGRES_PASSWORD`, `DATABASE_URL`, `GUEST_TOKEN_SECRET`) yang hanya disimpan di cluster, lalu menerapkan:

- `ikatan-postgres` (StatefulSet, PVC 2Gi), `ikatan-redis` (AOF, PVC 256Mi)
- `ikatan-api`, `ikatan-worker` (berbagi PVC media `ikatan-media`; satu node → RWO cukup), `ikatan-web`
- Ingress Traefik `ikatan-live` (`ikatan.live`): `/v1`, `/media` → API, sisanya → web. Ingress `ikatan` (`ikatan.goylearncloud.xyz`) hanya redirect 301 lewat Middleware `to-ikatan-live`
- NetworkPolicy default-deny: hanya Traefik → web/api, web → api, api/worker → data
- Semua container non-root, `readOnlyRootFilesystem`, capability di-drop, seccomp RuntimeDefault, limit memori kecil

Admin: set `ADMIN_EMAILS` (mis. `kubectl -n ikatan patch secret ikatan-secrets -p '{"stringData":{"ADMIN_EMAILS":"you@example.com"}}'` lalu `kubectl -n ikatan rollout restart deploy/ikatan-api`).

## Koleksi tema

30 tema dalam 4 koleksi (`templates.collection`, migrasi `0003_collections`; terpisah dari tier harga): Klasik & Adat (1–11), Animasi 3D & Pixel (12–15), Foto Editorial (16–24), Ilustrasi Pasangan (25–30, Premium). Palet 19–30 dari `color-palette/` (panduan tim bisnis). Detail desain per tema: `PROGRESS.md` §3.

## Tema foto (16–18) & foto demo

Tema `abu` (Abu Foto Elegan), `ivory` (Ivory Arch Foto), `film` (Editorial Film Foto) — tier klasik (Basic & Premium), migrasi `0002_photo_templates`.
Layout di `web/components/invitation/photo.tsx` + sampul di `covers/photo.tsx`; slot foto baru di content JSONB:
`bride_photo`, `groom_photo`, `couple_photo`, `event_bg_photo`, `closing_photo`, `story[].photo` (hanya path `/media/<uuid>.jpg` hasil pipeline unggah; slot kosong → warna polos).
Editor: panel "Foto per bagian" di Foto & musik. Batas unggah foto per undangan dinaikkan ke 20 (galeri tetap maks. 12).
Foto demo (landing, `/tema/*`, thumbnail galeri tema) ada di `web/public/assets/demo/` — foto Unsplash berlisensi CC0 via Wikimedia Commons, sudah di-crop & EXIF dihapus; sumber per file di `CREDITS.txt`.

## Musik bawaan

`web/public/music/`: 6 rekaman karya klasik berlisensi bebas (default `salut-damour.mp3`, Elgar — biola & piano; atribusi di `CREDITS.txt`) + 3 lagu sintetis dari `tools/music/render.mjs` (`senja-berdua`, `kanon-d`, `janji-suci`).
Daftar di `web/lib/music.ts` harus sinkron dengan whitelist `invitation.MusicLibrary` di backend; selain itu hanya unggahan `/media/<uuid>.mp3|m4a` yang diterima.
Lagu komersial tidak dibundel karena butuh lisensi; pengguna bisa mengunggah lagu sendiri atas tanggung jawabnya.

## Penyimpangan dari plan.md

- **K3s, bukan docker-compose** (atas permintaan). Media disimpan di PVC (`STORAGE_DRIVER=local`, URL unggah ditandatangani HMAC dengan content-type & ukuran terkunci) alih-alih MinIO karena memori node terbatas; driver S3/MinIO tetap tersedia.
- Query SQL ditulis tangan dengan pgx (bukan sqlc).
- Thumbnail dihasilkan sebagai JPEG (re-encode menghapus EXIF), bukan WebP — Go stdlib tidak punya encoder WebP.
- Token tamu deterministik: 128 bit pertama HMAC-SHA256(secret, guest_id); DB hanya menyimpan SHA-256 token.
- Template pesan WhatsApp disimpan di perangkat (localStorage), bukan di server.
- Pembayaran nyata belum diintegrasikan: antarmuka `payment.Provider` siap untuk gateway (webhook + verifikasi status).
