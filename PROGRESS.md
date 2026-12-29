# PROGRESS — Ikatan.live (dulu ikatan.id)

Catatan status untuk agent/engineer berikutnya. Spesifikasi awal ada di `plan.md`, cara menjalankan & deploy di `README.md`.
Terakhir diperbarui: **26 Desember 2026**.

**Live:** https://ikatan.live — K3s, namespace `ikatan`, image tag terakhir `20261229145749` (renderer `20261229142325`), dari registry sendiri `localhost:5055` (`deploy/k8s/05-registry.yaml`). Domain lama https://ikatan.goylearncloud.xyz redirect 301 (path + query ikut) ke ikatan.live.

---

## 1. Ringkasan status

| Area | Status | Catatan |
| --- | --- | --- |
| Backend Go (API + worker) | ✅ selesai | auth, invitation, payment (mock), guest, rsvp, upload, admin, account, jobs |
| Web Next.js 16 | ✅ selesai | landing, `/masuk`, `/dashboard` + editor, `/i/[slug]`, `/tema/[slug]`, `/admin`, `/privasi`, `/syarat` |
| 30 tema dalam 4 koleksi | ✅ selesai | Klasik & Adat (10), Animasi 3D & Pixel (5), Foto Editorial (9), Ilustrasi Pasangan (6) |
| Musik bawaan | ✅ selesai | 6 rekaman klasik PD/CC + 3 sintetis |
| Email OTP via SMTP | ✅ selesai | HTML bermerek + teks polos, secret `ikatan-smtp` |
| Deploy K3s | ✅ selesai | zero-downtime (maxUnavailable 0 + preStop 10s) |
| Pembayaran nyata | ❌ belum | hanya `PAYMENT_PROVIDER=mock`; interface `payment.Provider` siap |
| Login password | ❌ sengaja tidak ada | login = OTP email atau Google |
| Repo git | ❌ belum | folder ini belum `git init` |

---

## 2. Riwayat pekerjaan (ringkas)

1. **Fondasi** — implementasi `plan.md`: Go 1.24 (chi, pgx, migrasi embedded, go-redis), Next.js 16/React 19, Postgres 16, Redis 7, media lokal/S3, mock payment, 15 tema awal.
2. **Deploy K3s** — image dibangun dengan `crane` (tanpa Docker) → `localhost:5000`; Traefik + Cloudflare; NetworkPolicy; container non-root & read-only.
3. **Tema foto 16–18** (`abu`, `ivory`, `film`) + foto demo CC0 di semua tema; migrasi `0002_photo_templates`.
4. **Perbaikan "Petunjuk arah"** — dulu link Maps tidak valid → error *Invalid Dynamic Link* (Firebase).
   - `web/lib/format.ts` → `directionsUrl(e)`: pakai `maps_url` hanya bila `maps.app.goo.gl/<id≥4>` atau `google.com/maps/...` yang lengkap; selain itu fallback `https://www.google.com/maps/dir/?api=1&destination=<alamat>`.
   - Backend `invitation.ValidMapsURL` menolak `goo.gl/maps` & URL setengah jadi (tes: `backend/internal/invitation/maps_test.go`).
5. **Musik** — synth lama dinilai kurang; permintaan "Marry You – Bruno Mars" **ditolak (hak cipta)**. Diganti rekaman nyata PD/CC dari Wikimedia Commons (lihat §4).
6. **SMTP/OTP** — env `SMTP_*` dari secret `ikatan-smtp` (optional) di api & worker; email OTP HTML (kotak 6 digit, tombol, peringatan) di `backend/internal/platform/mail/otp.go`; `dev_code` hanya dikembalikan bila dev **dan** SMTP belum dikonfigurasi.
7. **Redesign tema 1–15** (feedback: "setiap section monoton, tema sama saja, Pixel Arcade menyeramkan") — lihat §3.

8. **Perluasan katalog (26 Des 2026)** — permintaan tim bisnis: perbanyak pilihan tema dengan referensi struktur katalog nikustory.com + palet di `color-palette/*.pdf`.
   - Dari nikustory hanya diambil **struktur katalog** (koleksi gaya + pilihan foto/tanpa foto). Desain, layout, ornamen & karakter **tidak** disalin — PDF tim bisnis sendiri mewajibkan orisinalitas (§04–05 PDF).
   - Dimensi baru **koleksi** (`templates.collection`, migrasi `0003_collections`), terpisah dari tier harga (classic/premium). Admin tetap bisa mengubah tier per tema.
   - 12 tema baru dari 12 palet PDF: Foto Editorial 19–24 (Basic & Premium) dan Ilustrasi 25–30 (Premium).
   - Ilustrasi: opsi mempelai wanita **veil/hijab** (`content.bride_style`), bisa dipilih di tab Tema dan dicoba di demo `/tema/<slug>?gaya=hijab|veil`. Default per tema (`HIJAB_DEFAULT` di `themes.ts`): **kakao, dongeng, mauve berhijab**; lavender, tanah veil; hutan sanggul. Pilihan eksplisit pasangan selalu menang.
9. **Rebrand ke Ikatan.live (26 Des 2026).** Domain ikatan.id sudah dimiliki pihak lain. Semua teks yang terlihat pengguna kini memakai Ikatan.live: logo, judul halaman, footer undangan, email OTP, default `SMTP_FROM`, PRODID/UID .ics. Module path Go `ikatan.id/backend` sengaja tidak diubah karena hanya internal.
10. **Aset Shopee (26 Des 2026).** Brief ada di `catalog-shopee/materi-shopee.md`, hasilnya di `catalog-shopee/IKATAN.LIVE — SHOPEE ASSETS/`:
11. **Pindah ke domain ikatan.live (26 Des 2026).** Ingress baru `ikatan-live` + secret TLS `ikatan-live-tls`; `APP_BASE_URL=https://ikatan.live` (tautan undangan, email OTP, URL upload). Domain lama redirect 301 via Traefik Middleware `to-ikatan-live`. Modul Go diganti `ikatan.live/backend`. Nama pengirim di secret `ikatan-smtp` diganti ke Ikatan.live tanpa mengubah alamat pengirim.
12. **Formulir pesanan Shopee (26 Des 2026).** Pembeli Shopee tidak bayar di website. Admin membuat formulir di Admin → *Formulir Shopee* (pilih tema + paket, no. pesanan opsional) → dapat link `/formulir/{token}` + kode aktivasi `XXXX-XXXX` + pesan siap tempel untuk chat Shopee. Pembeli mengisi data (kontak, mempelai + orang tua/wali, akad, resepsi opsional, wali nikah, link folder foto, catatan) dan mengirim dengan kode. Saat dikirim: akun pembeli dibuat dari email, undangan **draf yang sudah lunas** dibuat (order `gateway=shopee` masuk ke pendapatan/refund), isian lengkap tersimpan untuk admin. Admin bisa membuka & mengedit draf itu ("Mode admin", dicatat `admin.act_as` di audit log); undangan yang bukan dari formulir tetap tidak bisa dibuka admin. Pengaman: token acak 16 karakter, kode dikunci setelah 10 kali salah (admin bisa buat kode baru), rate limit per IP, formulir sekali pakai. Kode: `backend/internal/orderform`, migrasi `0004_order_forms`, `web/components/forms/OrderForm.tsx`, `web/components/admin/FormsTab.tsx`; tes `TestShopeeOrderForm`.
13. **Ringkasan admin diperkaya (27 Des 2026).** `GET /v1/admin/stats` kini mengembalikan ringkasan lengkap (kunci lama tetap ada): pendapatan hari ini/bulan ini vs bulan lalu/30 hari vs 30 hari sebelumnya/total, rata-rata order, konversi undangan berbayar, order tertunda & refund, grafik pendapatan harian 30 hari (WIB), sumber penjualan (Shopee vs Website), per paket & jenis order, status undangan, formulir Shopee, keterlibatan tamu (tamu, RSVP, ucapan, media), daftar *Perlu ditindaklanjuti* (ucapan dilaporkan, formulir terkunci/basi, sudah bayar belum terbit, pembayaran tertunda, media macet/ditolak, segera kedaluwarsa), acara 30 hari ke depan, tema terpopuler, order terbaru. Kode: `backend/internal/admin/stats.go`, `web/components/admin/OverviewTab.tsx`.
14. **Koleksi tema bisa diatur admin (27 Des 2026).** Dimensi 3D dipindah ke Animasi 3D & Pixel (migrasi `0005_dimensi_animasi`; Klasik & Adat 10, Animasi 5). Admin → *Tema & tier* punya kolom **Koleksi** (`PATCH /v1/admin/templates/{id}` menerima `collection`, tercatat di audit log). Katalog di beranda, editor (pilih tema), modal buat undangan dan kartu paket kini membaca tier/koleksi/status aktif dari `GET /v1/templates` lewat `web/lib/catalog.ts` (sebelumnya statis dari `themes.ts`, jadi perubahan tier dari admin dulu tidak terlihat di katalog). Opsi hijab di formulir Shopee kini mengikuti jenis tema (ilustrasi), bukan koleksinya. Aset Shopee Dimensi dirender ulang ke `ANIMASI_3D_PIXEL`, ZIP diperbarui. Tanda ★ Premium di halaman demo `/tema/[slug]` dan peringatan "tema Premium di paket Basic" di editor juga membaca tier dari database.
15. **Integrasi QRIS doit.id (28 Des 2026), tahap sandbox.** Folder kerja dan log progres: `integrations/doit/` (README + PROGRESS). Admin → *Pembayaran* memilih mode Simulasi / Sandbox / Production (`payment_settings`, migrasi `0006`). Kunci API dari secret `ikatan-doit` (opsional). Pembeli melihat QR QRIS (dirender server, otomatis diperbarui saat QR 10 menit habis). Webhook `https://ikatan.live/v1/webhooks/payment/doit` memverifikasi HMAC lalu mengecek ulang ke doit.id; semua webhook dicatat dan terlihat di admin. Pembayaran sandbox tidak dihitung pendapatan. Tes `TestDoitQRIS` memakai server doit.id palsu. Kunci sandbox terpasang dan uji end-to-end sandbox berhasil (16:12Z). Mode saat ini **Sandbox**. Server masih `APP_ENV=development` (label dev di dashboard, situs noindex); pindah ke production ditunda atas keputusan user.
16. **Rate limit email OTP diperketat (28 Des 2026).** Lapisan batas di `RequestOTP`: per email 3/menit, 10/jam, 20/hari; per IP 20/jam, 60/hari (IPv6 dihitung per /64); dan batas total seluruh situs `OTP_GLOBAL_PER_HOUR` (default 300) dan `OTP_GLOBAL_PER_DAY` (default 2000) supaya bot dengan banyak IP tidak bisa membanjiri SMTP. Kalau batas total tercapai, log mencatat WARN `otp: site-wide email limit reached`. Semua batas fail-closed kalau Redis error. Endpoint juga butuh cookie CSRF.
17. **Pengamanan pembayaran QRIS (28 Des 2026).** Mode uji (Simulasi & Sandbox) default hanya untuk admin (`payment_settings.test_admin_only`, migrasi `0007`, toggle di Admin → Pembayaran); pengguna biasa melihat "pembayaran sedang dalam uji coba" dan `payment_mode: testing`. Sebelumnya, di server yang masih APP_ENV=development, siapa pun bisa "Simulasikan bayar" dan mendapat undangan lunas gratis. Simulasi bayar kini hanya berlaku saat mode Simulasi aktif dan untuk order yang masih tertunda (order lama yang sudah batal tidak bisa dihidupkan lagi). Semua jalur lunas doit (webhook & polling QR) lewat `ConfirmDoitPaid`: data dibaca ulang dengan API key kita, lalu status paid, referensi `IKT-<order>` dan jumlah harus cocok persis. Webhook tidak lagi percaya isi event kalau API key tidak ada. Batas buat order: 5/menit dan 30/jam per pengguna, 60/menit total (kuota doit 120/menit per key). Polling QR 15/menit. Tagihan doit yang sudah terbuat tapi order-nya gagal disimpan langsung dibatalkan. Harga di bawah Rp1.000 ditolak. Tes di `TestDoitQRIS` mencakup kurang bayar, referensi palsu, dan gating admin-only.
18. **Pembayaran uji dengan persetujuan admin (29 Des 2026).** `payment_settings.test_access` (migrasi `0008`, menggantikan `test_admin_only`): `admins` / `approval` / `open`, diatur di Admin → Pembayaran. Di `approval`, order uji pengguna biasa ditandai `needs_approval`; setelah dibayar, statusnya menjadi `review` (undangan belum aktif). Admin klik Setujui atau Tolak di Order & refund (`POST /v1/admin/payments/orders/{id}/approve|reject`, tercatat di audit). Order `rejected` tidak bisa dihidupkan lagi oleh webhook ulang. Selama ada order `review`, pembeli tidak bisa membuat order baru (`ORDER_IN_REVIEW`). Halaman Bayar mengecek tiap 15 detik dan memberi tahu saat disetujui atau ditolak. Ringkasan admin punya item "pembayaran uji menunggu persetujuan". Production diset ke `approval` atas permintaan user.
19. **Koleksi "Cerita Bergerak" (29 Des 2026).** Tiga tema premium baru: 31 `merpati` (Merpati Cinta, siang, krem dan magenta), 32 `senja` (Senja Taman, senja, peach dan bata), 33 `malam` (Malam Berbintang, malam, navy dan emas). Gaya animasinya mengikuti video referensi tim bisnis `motion-animation/Template_invitation_motions.mp4`, tetapi semua gambar digambar ulang sebagai vektor orisinal; tidak ada aset, nama, atau foto yang diambil dari video. Kode ada di `web/components/invitation/story/`: `looks.ts` (palet), `art.tsx` (stiker, merpati yang menggambar dirinya sendiri, taman, ruang tamu, bingkai emas, bingkai perangko, amplop) dan `StoryView.tsx` (adegan). Setiap adegan baru diputar saat masuk layar (IntersectionObserver), dan baru setelah sampul ditutup. Animasinya memakai kelas `st-*` di `globals.css`, dan semuanya dimatikan saat `prefers-reduced-motion`. Font yang dipakai: Yellowtail dan Mali. Ada migrasi `0009_motion_story` (koleksi `cerita` dan tiga template).
20. **Kamera bergerak (29 Des 2026; awalnya prototipe Merpati, kini dipakai ketiga tema Cerita Bergerak).** Ini menjawab masukan tim bisnis bahwa video referensinya terasa seperti ada kamera yang merekam: geser, zoom in dan zoom out, dengan layer berlapis. Di Merpati, bagian pembuka dimainkan sebagai *camera reel*: panggung ditahan (sticky), lalu scroll menggerakkan kamera virtual melintasi "dunia" gambar yang lebih besar dari layar. Mesinnya ada di `web/components/invitation/story/camera.tsx`: jalur kamera (titik kunci posisi dan zoom), layer parallax dengan kedalaman, aktor yang berjalan di sepanjang path, tween, teks keterangan, tombol Putar otomatis, dan bilah progres. Naskahnya ada di `story/reel.tsx`, berisi tiga shot: (1) langit, dari zoom cincin mundur ke merpati lalu nama; (2) taman, kamera mengikuti kucing berjalan ke pintu, pintu terbuka, lalu kamera menyelam masuk; (3) ruang tamu, zoom ke figura, ke kucing, lalu mundur. Shot berganti dengan efek memudar. Saat di-scroll mundur, kamera ikut mundur. Mesin ini berjalan di mode tertanam (`.inv` yang di-scroll, termasuk `/tema` dan pratinjau editor) maupun di halaman publik (scroll `window`; `.inv` memakai `overflow-x: clip` supaya sticky berfungsi). Jika `prefers-reduced-motion` aktif, tampilan kembali ke adegan biasa. Ketiga tema memakai naskah yang sama dengan warna masing-masing (`camera: true` di `looks.ts`): Senja dengan matahari terbenam di balik pintu, Malam dengan bulan sabit dan jendela pintu yang menyala. Catatan: layer langit (depth .25) tertinggal dari kamera, jadi benda di langit harus ditaruh sekitar 150 unit lebih ke kiri dari posisi yang diinginkan saat kamera berada di pintu.
21. **Personalisasi Cerita Bergerak (29 Des 2026).** Nama tamu (dari `?to=`) muncul di dalam adegan: di keset depan pintu ("Selamat datang, …") dan di amplop di ruang tamu ("Untuk …"); kamera berhenti sebentar di keduanya. Pemilik undangan bisa memilih hewan (kucing/anjing/kelinci/tanpa hewan, `content.story_pet`) dan menentukan urutan atau menyembunyikan shot pembuka (`content.story_scenes`: `langit`, `taman`, `rumah`) di tab Tema editor (panel `StoryOptions`, hanya untuk tema keluarga `story`). Backend memvalidasi kedua field ini (`invitation/content.go`, tes `story_test.go`).
22. **Kamera untuk bagian isi (29 Des 2026).** Bagian sesudah pembuka kini juga berupa shot kamera (`story/sections.tsx`), masing-masing sebagai `CameraReel` terpisah (petunjuk "Gulir pelan-pelan" hanya di reel pertama): **Mempelai** (dinding dengan dua figura emas; kamera geser dari mempelai wanita ke pria, kartu nama/orang tua/Instagram sebagai caption), **Save the date** (kalender meja bulan acara; kamera zoom ke tanggal lalu hati tergambar mengikuti scroll; detail acara, lokasi, dan hitung mundur tetap sebagai adegan biasa di bawahnya), **Kisah** (jalan setapak dengan papan penunjuk per momen, maks. 8; hewan peliharaan ikut berjalan; tiap momen jadi caption), **Galeri** (papan gabus berisi polaroid, maks. 7; kamera melompat antar-foto; foto tetap bisa diketuk untuk membuka lightbox). Shot dilewati bila datanya kosong. Layer dan caption reel memakai `pointer-events: none` kecuali tautan/tombol di dalamnya.
23. **Video story MP4 (29 Des 2026).** Pemilik undangan Cerita Bergerak yang sudah terbit bisa membuat video vertikal 720×1280 berdurasi ±18 detik (adegan pembuka + musik undangan, diakhiri kartu nama, tanggal, nama tamu opsional, dan link `ikatan.live/i/<slug>`) dari tab Tema (kartu `components/dashboard/StoryVideo.tsx`: antre → direkam → pratinjau, Unduh, Bagikan). Alurnya:
    - **Antrean:** tabel `reel_videos` (migrasi `0010`) sekaligus jadi antrean. Worker mengambil satu per satu (`FOR UPDATE SKIP LOCKED`) di loop terpisah dari antrean Redis, jadi email dan foto tidak ikut tertahan. Gagal dicoba ulang 1×; job yang macet >15 menit (misalnya worker restart) dikembalikan ke antrean. Batasan: 1 job aktif per undangan, 5 video per undangan per 24 jam, maksimal 30 antrean se-situs.
    - **Render:** worker memanggil service baru `ikatan-render` (`renderer/`, image Playwright + ffmpeg statis, CPU dibatasi 1,5 core), yang membuka `/render/reel/<id>?t=<token>` di web. Token HMAC berlaku 20 menit dan hanya selama baris itu berstatus `rendering`, sehingga undangan privat tetap aman. Halaman `ReelFilm.tsx` digerakkan frame demi frame lewat `window.__film` dengan jam virtual untuk semua animasi CSS, jadi gerakan di video tetap berkecepatan asli. Hasilnya dikirim balik ke worker lalu disimpan sebagai `media/reel-<id>.mp4`. Uji lokal: satu video ±66 detik, ±2,3 MB.
    - **Pembersihan:** setiap hari pukul 03:00 WIB (dan saat worker start) file yang lewat `REEL_RETENTION_HOURS` (72 jam) dihapus, total dijaga di bawah `REEL_MAX_TOTAL_MB` (500 MB, dicek juga setiap kali video selesai), dan baris lama >30 hari dibuang; bila gagal (mis. migrasi belum jalan) dicoba lagi 5 menit kemudian. Video milik undangan yang dihapus dibersihkan di sweep 10 menitan (FK `ON DELETE SET NULL`).
    - **Deploy:** `renderer/build-image.sh` → `RENDER_TAG`, lalu `TAG=… RENDER_TAG=… deploy/k8s/deploy.sh` (manifest `25-render.yaml`, network policy worker→render dan render→web, config `RENDER_URL`/`WEB_INTERNAL_URL`/`REEL_*`). Tes: `internal/app/reel_test.go`.
24. **Tampilan harga promo (29 Des 2026).** Atas permintaan tim bisnis, harga tampil seolah promo: Basic ~~Rp50.000~~ Rp25.000 (−50%), Premium ~~Rp100.000~~ Rp75.000 (−25%), di landing page (hero + kartu harga), tab Pembayaran, banner draf, dan pop-up upsell. Angka tampilan ada di satu tempat, `web/lib/pricing.tsx` (`PRICES`, komponen `Was` dengan `aria-label` "Harga normal …"). Harga yang benar-benar ditagih tetap dari server (`packages.price_idr`, tidak diubah). Halaman Syarat dan admin tetap menampilkan harga sebenarnya saja.
25. **Desain Sendiri (29 Des 2026).** Pelanggan bisa membawa undangan buatan sendiri, dan kami yang mengonlinekannya. Paket terpisah `custom` "Desain Sendiri" seharga Rp15.000, maksimal 3 revisi, tanpa harga coret. Paket ini hanya berlaku untuk dua template di koleksi `sendiri` (migrasi 0011): `desain-video` dan `desain-html`. Kedua template itu tidak masuk katalog, hitungan tema, maupun `/tema` (`CUSTOM_THEMES` di `themes.ts`). Tamu tetap mendapat nama personal, RSVP, ucapan, dan amplop digital lewat bottom sheet (`components/invitation/custom.tsx`).
    - **Video:** MP4, MOV, atau WebM, maksimal 90 MB dan 10 menit. Video tidak lewat antrean Redis. Loop worker `reel.Renderer.StepTranscode` mengirimnya ke renderer `POST /transcode`: ffmpeg mengubah sisi pendek ke ≤720 px (H.264 CRF 24 + AAC, faststart), lalu `POST /poster` membuat JPG. Proses berjalan satu per satu, bergantian dengan video story. Job yang macet lebih dari 25 menit ditolak. Tampilan tamu: sampul dengan nama tamu dan tombol "Putar undangan", lalu pemutar layar penuh dengan tap untuk putar/jeda, tombol putar/jeda, seek bar, mute, dan kartu penutup dengan RSVP/Ucapan/Putar ulang.
    - **HTML:** satu `.html` atau `.zip` (maksimal 20 MB, 400 file, 80 MB setelah diekstrak). ZIP dilindungi dari zip-slip, isi satu folder teratas otomatis diratakan, dan wajib ada `index.html`. File disimpan dengan key buatan kami, `site/<id>/<n>.<ext>`, beserta peta path di `media.site_files`. File disajikan di `/media/site/<id>/<key>/<path>` dengan `CSP: sandbox allow-scripts …` tanpa allow-same-origin, sehingga halaman berjalan di origin opaque: cookie, storage, dan API kami diblokir (sudah diverifikasi). `<key>` berisi `pub` setelah admin menyetujui, atau token HMAC pratinjau yang berlaku 2 jam. Tidak bisa terbit sebelum disetujui (409 `CUSTOM_DESIGN_IN_REVIEW`). Admin memeriksa di Admin → "Review desain HTML" (`/v1/admin/sites`), lalu pemilik diberi email setuju/tolak (dengan catatan). Nama tamu dikirim lewat `#to=` di URL iframe dan juga lewat postMessage.
    - Upload ke `/v1/uploads/local` dan media dikecualikan dari timeout 30 dtk (`timeoutExcept`), dengan deadline baca/tulis sendiri. CSP web ditambah `frame-src 'self'`. Landing page punya section `#desain-sendiri` ("Mau dari template, atau sudah punya desain undangan sendiri? Kami bantu onlinekan"), tautan "BARU" di hero, baris paket di bagian harga, dan FAQ.
    - 2 foto sampul, 30 video promo dan 30 foto katalog, semuanya 1080×1080, plus file ZIP-nya.
    - Generator ada di `04_FILE_SUMBER/` (Playwright + ffmpeg, membaca `themes.ts`). Cara menjalankan ulang ada di README folder itu.
    - Kalau harga, T&C atau tema berubah, render ulang asetnya.
26. **Ubah tautan undangan (29 Des 2026).** Tautan `/i/<slug>` dibuat sekali dari nama saat undangan dibuat dan tidak ikut berubah saat nama diedit. Pemilik bisa mengubahnya di Pengaturan → Tautan undangan (`PUT /v1/invitations/{id}/slug`, cek ketersediaan di `GET …/slug-check`). Ada tombol "Sesuaikan dengan nama", dan header editor punya pintasan "Ubah tautan". Format: 3–40 karakter `a-z0-9-`, dan beberapa kata dicadangkan. Sebelum terbit, perubahan bebas dan tidak meninggalkan alias. Setelah terbit, maksimal 3 kali, dan tautan lama disimpan di `invitation_slug_aliases` (migrasi 0012). `GetPublished` me-resolve alias, sehingga RSVP, ucapan, `.ics`, dan tautan personal `?g=` lewat tautan lama tetap jalan. Halaman `/i/<lama>` dialihkan (307) ke `/i/<baru>` dengan `?g=` tetap terbawa. Tautan lama tidak bisa diambil pemilik lain. Pemilik bisa memakai kembali tautan lamanya sendiri. Ada advisory lock per slug untuk mencegah balapan.

---

## 3. Sistem tema (penting untuk siapa pun yang mengubah tampilan)

File utama:

| File | Isi |
| --- | --- |
| `web/components/invitation/themes.ts` | token warna/font per tema (`bg`, `text`, `muted`, `accent`, `hero`, `ornament`, dll.) |
| `web/components/invitation/look.tsx` | **"look" per tema**: pola latar SVG, motif judul, ornamen pojok, pemisah section, partikel, warna band, varian layout |
| `web/components/invitation/InvitationView.tsx` | renderer tema 1–15 (memakai `look.tsx`) |
| `web/components/invitation/photo.tsx` | renderer tema foto 16–18 (tidak memakai `look.tsx`) + `PhotoDock` |
| `web/components/invitation/editorial.tsx` | renderer **Foto Editorial** 19–24 (config `EDITORIAL` per tema: varian hero, frame, galeri, ornamen, warna panel) |
| `web/components/invitation/art.tsx` | **ilustrasi pasangan** SVG orisinal (`CoupleArt`, pakaian per tema di `OUTFITS`, veil/hijab, busana Jawa untuk `hutan`) |
| `web/components/invitation/covers/editorial.tsx`, `covers/illus.tsx` | sampul 19–24 dan 25–30 (`IllusDecor` = latar adegan per tema) |
| `web/components/invitation/covers/*` | sampul (premium: `premium.tsx`, foto: `photo.tsx`) |
| `web/app/globals.css` | animasi partikel `.pt-fall`, `.pt-rise`, `.twinkle` (otomatis mati di `prefers-reduced-motion`) |

Konsep `look.tsx`:
- **Band**: tiap section dibungkus `<Band>` dengan jenis `plain | alt | pattern | dark`. Default `BASE_BANDS` (couple=pattern, quote=dark, events=alt, story=plain, gallery=dark, rsvp=alt, gifts=plain, wishes=pattern), bisa di-override per tema lewat `bands`.
- **Divider** antar band berbentuk khas: wave, tumpal, line, scallop, chevron, torn, arches, hills, fade, slant, pixel.
- **Varian layout** per tema: couple (`stack|side|cards`), events (`cards|ticket|timeline|calendar`), gallery (`grid|masonry|polaroid|carousel`), quote (`band|note|dialog`), story (`line|zigzag`).

| # | Tema | Couple | Acara | Galeri | Pemisah | Khas |
|---|---|---|---|---|---|---|
| 1 | sage | side | cards | masonry | wave | daun, partikel daun |
| 2 | jawa | stack | calendar | grid | tumpal | kawung, gunungan, label "Mempelai kakung" |
| 3 | monokrom | side | timeline | grid | line | label "01 — The Bride" |
| 4 | blush | cards | cards | polaroid | scallop | kelopak jatuh, cerita zig-zag |
| 5 | royal | side | ticket | grid | chevron | lattice emas, mahkota, bintang berkelip |
| 6 | rustic | cards | ticket | polaroid | torn | kutipan "catatan kertas" |
| 7 | bali | stack | calendar | carousel | wave | kamboja |
| 8 | islami | stack | cards (atas kubah) | grid | arches | bintang 8, lentera |
| 9 | terracotta | side | calendar | masonry | hills | matahari terbit |
| 10 | celestial | stack | timeline | carousel | fade | bulan & bintang |
| 11 | dimensi | cards | cards | carousel | slant | gelembung |
| 12 | pixel | side | ticket | grid | pixel | dialog game, PLAYER 1/2, hati naik |
| 13 | kubus | side | calendar | grid | slant | kubus isometrik |
| 14 | arcade | side | ticket | grid | pixel | **ceria**: ungu/pink/kuning, konfeti, pelangi pixel, kapel beratap hati |
| 15 | journey | cards | timeline | polaroid | hills | kontur peta, pin |
| 16–18 | abu / ivory / film | — | — | — | — | layout foto sendiri (`photo.tsx`) |
| 25 | kakao (Oat & Cocoa) | side | cards | masonry | wave | ilustrasi, tekstur linen |
| 26 | dongeng (Sage Storybook) | stack | timeline | polaroid | hills | tanaman monoline, kutipan catatan |
| 27 | mauve (Blush & Mauve) | cards | cards | carousel | scallop | pita & kelopak |
| 28 | lavender (Lavender Sketch) | side | timeline | masonry | fade | gaya sketsa (outline) + cat air |
| 29 | tanah (Terracotta Tale) | side | calendar | grid | organic | bukit organik, tekstur kertas |
| 30 | hutan (Forest & Champagne) | stack | ticket | grid | tumpal | beskap + blangkon, kebaya + sanggul + ronce melati, batik kawung |

**Foto Editorial 19–24** (`editorial.tsx`, bukan `look.tsx`). Aturan PDF: 60% dasar terang, 30% warna tema (panel), 10% aksen gelap/metalik; tanpa frame oval/arch dan tanpa ornamen watercolor sudut (ciri referensi kompetitor).

| # | Tema | Hero | Frame | Galeri | Ornamen |
|---|---|---|---|---|---|
| 19 | mocha (Mocha Muse) | split (foto penuh + blok teks asimetris) | persegi | editorial (1 lebar + 2) | tekstur linen |
| 20 | botani (Sage Botanical Foto) | inset (kartu nama menumpuk foto) | rounded | mosaic | botani monoline |
| 21 | sampanye (Champagne Classic) | frame | garis ganda | editorial | gold rule kecil |
| 22 | romansa (Blush Romance) | inset | rounded | mosaic | bunga monoline |
| 23 | biru (Dusty Blue) | offset (tanggal vertikal) | tinggi + bayangan blok | strip geser | — |
| 24 | burgundi (Burgundy Affair) | panel burgundy di atas foto | persegi | editorial | gold rule |

**Koleksi** (`COLLECTIONS` di `themes.ts`, harus sinkron dengan `templates.collection`): `klasik`, `animasi`, `foto`, `ilustrasi`. Filter koleksi + filter paket ada di tab Tema dashboard dan landing. Menambah tema baru = baris di migrasi + entri `THEMES` + cover di `covers/index.tsx` (+ `LOOKS`/`EDITORIAL`/`OUTFITS` sesuai family).

Aturan yang sudah disepakati:
- Undangan pernikahan harus **bergembira** — hindari nuansa gelap/menyeramkan (alasan Arcade dirombak).
- Hindari simbol agama spesifik di ornamen umum (salib di kapel Arcade diganti hati).
- Di tema pixel, `&` diganti hati pixel (`Amp`) karena font Silkscreen membuat `&` mirip `€`.
- Ilustrasi: gaya karakter sendiri (faceless, proporsi jenjang) — **bukan chibi**; tiap tema beda kombinasi warna busana & warna kulit (arahan PDF).
- Pinyon Script menggambar `&` seperti centang → `&` di tema berfont Pinyon memakai serif heading (italic).
- Kontras teks semua kombinasi band **≥ 4.5:1** (WCAG AA). Saat mengganti warna, cek ulang (skrip sederhana: hitung luminans relatif `text/muted` vs `bg/alt/dark`).

---

## 4. Musik

`web/lib/music.ts` (frontend) dan `invitation.MusicLibrary` di `backend/internal/invitation/content.go` (whitelist backend) **harus selalu sinkron**.
Default: `DefaultMusic = "/music/salut-damour.mp3"`.

| File | Karya | Lisensi |
| --- | --- | --- |
| salut-damour.mp3 | Elgar — Salut d'Amour (biola & piano) | CC BY 3.0 |
| romanze-mozart.mp3 | Mozart — Romanze | PD (Musopen) |
| jesu-joy.mp3 | Bach — Jesu, Joy of Man's Desiring | CC0 |
| clair-de-lune.mp3 | Debussy — Clair de lune | PD |
| nocturne-chopin.mp3 | Chopin — Nocturne | CC0 |
| wedding-march.mp3 | Mendelssohn — Wedding March | PD |
| senja-berdua / kanon-d / janji-suci | sintetis (`tools/music/render.mjs`) | orisinal / PD |

Atribusi lengkap: `web/public/music/CREDITS.txt` (ditautkan dari editor). Lagu komersial tidak boleh dibundel.

---

## 5. Operasional & deploy

- Resep build/deploy: `README.md` → "Deploy ke K3s". Catatan tambahan:
  - `crane` ada di `~/go/bin` → **wajib** `export PATH=$PATH:~/go/bin`. Jangan sembunyikan output crane: push yang gagal diam-diam membuat pod baru `ImagePullBackOff` (situs tetap hidup di pod lama, tapi tidak ada yang ter-deploy). Selalu cek `kubectl -n ikatan get pods` setelah `deploy.sh`.
  - Jika hanya satu sisi berubah, `crane copy` image sisi lain dari tag lama ke tag baru.
  - Rewrite `/v1` Next.js di-bake saat build → build untuk cluster dengan `API_INTERNAL_URL=http://ikatan-api:8080`.
  - Go env yang dipakai: `GOTOOLCHAIN=local GOFLAGS=-mod=mod GOPROXY=https://mirrors.tencent.com/go/,direct`.
- **Jangan** menjalankan `kubectl exec ... /app/worker` (akan menyalakan worker kedua).
- Secret di cluster (nilai **tidak** didokumentasikan di sini):
  - `ikatan-secrets` — `POSTGRES_PASSWORD`, `DATABASE_URL`, `GUEST_TOKEN_SECRET`, `ADMIN_EMAILS` (diisi pemilik).
  - `ikatan-smtp` — `host`, `port`, `username`, `password`, `from` (nama pengirim sudah `Ikatan.live`; alamatnya tetap alamat terverifikasi milik pemilik, bukan @ikatan.live). Dibuat pemilik; jangan dibaca/dicetak.
  - `ikatan-live-tls` (ikatan.live) dan `ikatan-tls` (domain lama) — sertifikat origin self-signed (Cloudflare mode *Full*).
- Admin bisa lebih dari satu: `ADMIN_EMAILS` dipisah koma. Daftar ini satu-satunya sumber status admin (dicek tiap request, kolom `users.is_admin` hanya disinkronkan saat login). Setelah mengubah → `kubectl -n ikatan rollout restart deploy/ikatan-api`.

## 6. Verifikasi

```bash
cd backend && go vet ./... && go test ./internal/... -count=1   # app (integrasi), invitation (maps), platform/mail (multipart)
cd web && npx tsc --noEmit
```
Visual: buka `/tema/<slug>` untuk ke-18 tema (data contoh dari `web/lib/sample.ts`). Pengecekan terakhir: semua tema 200, tanpa error halaman.

## 7. Backlog / ide berikutnya

- [ ] Situs/katalog memakai palet brand "Warm Editorial" (Warm Ivory #F7F3EC, Oat Beige #E6DACC, Soft Taupe #B5A18D, Mocha #806653, Espresso #382E29) sesuai PDF — **belum diterapkan**, menunggu keputusan (saat ini situs masih hijau sage).
- [ ] Integrasi payment gateway nyata (webhook + verifikasi status) — saat ini mock.
- [ ] Cloudflare Origin CA untuk mode *Full (strict)* (ganti `ikatan-tls`).
- [ ] `git init` + CI (vet, test, tsc, build).
- [ ] Tes visual otomatis per tema (screenshot regression) — sekarang manual via Playwright.
- [ ] Opsional: aktifkan Google login (`GOOGLE_CLIENT_ID/SECRET`).
- [ ] Opsional: lebih banyak lagu berlisensi bebas (selalu cek lisensi & tambahkan ke `CREDITS.txt`).
