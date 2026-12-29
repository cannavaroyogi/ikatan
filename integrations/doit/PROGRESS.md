# Progres integrasi QRIS doit.id

Status: **kode siap. Menunggu API key sandbox dari portal doit.id.**

## Checklist

- [x] Baca dokumentasi doit.id (QRIS, auth, webhook, sandbox). Ringkasannya ada di README.
- [x] Pilihan environment dari admin (Simulasi / Sandbox / Production). Default: Simulasi.
- [x] Klien doit.id: buat QRIS, cek status, regenerate QR, cancel, dan tes key.
- [x] Webhook `POST /v1/webhooks/payment/doit`: verifikasi HMAC, cek ulang status, idempoten, dan log.
- [x] Ping `webhook.test` dijawab 200 sebelum signing secret dipasang, supaya form portal lolos uji.
- [x] Tampilan pembeli: QR dirender server, hitung mundur, polling status, dan tombol "cek status".
- [x] Admin → Pembayaran: mode, status kunci (tanpa menampilkan nilainya), tes koneksi, Webhook URL, dan log webhook.
- [x] Pembayaran sandbox tidak dihitung sebagai pendapatan.
- [x] Tes otomatis dengan server doit.id palsu (`TestDoitQRIS`).
- [x] Deploy ke ikatan.live (tag 20261228212111). Webhook URL menjawab ping `webhook.test` dengan 200 dan menolak event tanpa signature dengan 401.
- [x] Buat aplikasi + API key sandbox di portal doit.id (**user**, 2026-12-28).
- [x] Pasang secret `ikatan-doit` (sandbox_api_key, sandbox_webhook_secret) lalu restart api (16:07Z).
- [x] Admin → Pembayaran: Tes koneksi sandbox OK, mode = Sandbox (16:08Z).
- [x] Kontrak API asli dicek: create (201) → get → cancel. Field `qr_content`, `hosted_url`, `expires_at`, dan `status` sesuai dengan `DoitPayment`.
- [x] Uji end-to-end sandbox: bayar → Simulasikan lunas → webhook → undangan lunas (2026-12-28 16:12Z, dikonfirmasi user).
- [x] Idempotency teruji di sandbox: `POST /v1/payments` diulang dengan `Idempotency-Key` yang sama mengembalikan payment yang sama, bukan transaksi baru (2026-12-29).
- [x] Uji `payment.expired`: dua order ikatan.live yang masih tertunda dibatalkan otomatis oleh webhook asli doit.id (2026-12-29 00:16 dan 09:37 WIB; undangan tetap draf). Kasus ini juga dikunci dengan tes otomatis.
- [x] Menolak signature palsu: uji mandiri lolos (semua varian palsu → 401, asli → 200), dan **"Uji webhook" di portal doit.id lulus** (2026-12-29 11:34 WIB, dikonfirmasi user).
- [ ] Production: QRIS live disetujui doit.id, key `pb_live_…` + signing secret, lalu pilih Production.
- [ ] (Nanti) Refund lewat API (`POST /v1/payments/{id}/refunds`). Saat ini refund admin hanya di database, dan dana dikembalikan lewat portal doit.id.

## Log

- 2026-12-29 11:50 WIB: **`payment.expired` untuk order tertunda terbukti di production**, dari data asli tanpa order uji baru.
  - `da7b4e74…`: QR habis waktu tepat di `expires_at` (00:16). Webhook bertanda tangan → "order dibatalkan (kedaluwarsa)", status cancelled, undangan tetap draf.
  - `b71ca8bc…`: tagihan dibatalkan sebelum habis waktu (09:37). Hasilnya sama.

  Tes otomatis baru di `TestDoitQRIS`:
  - expired palsu → 401 dan order tetap pending;
  - expired asli → cancelled;
  - expired yang dikirim ulang → 200 tanpa efek;
  - undangan tidak menjadi lunas;
  - expired untuk order yang sudah paid → tidak berubah.

- 2026-12-29 11:34 WIB: Tombol **"Uji webhook"** di portal dijalankan user dan **lulus**. Portal mengirim event `certification.probe`. Versi dengan signature palsu → "ditolak: signature tidak valid" (401). Versi bertanda tangan sah → diterima (sandbox, 200, diabaikan karena bukan event pembayaran).

- 2026-12-29 11:40 WIB: **Uji penolakan signature palsu** ke `https://ikatan.live/v1/webhooks/payment/doit` (skrip `scratchpad/doit/badsig.sh`; secret dibaca dari cluster tanpa ditampilkan). Hasil **401** untuk:
  - tanpa header;
  - hex acak;
  - ditandatangani dengan secret yang salah;
  - signature asli tapi body diubah;
  - signature asli tapi timestamp diubah;
  - header rusak;
  - bukan hex.

  Pembanding dengan signature asli → **200**. GET → 405 (route ada; POST tidak pernah menghasilkan 404/405). Pengecualian `webhook.test` tanpa signature sudah tidak berlaku, karena signing secret sandbox sudah terpasang.

- 2026-12-29 11:32 WIB: **Uji idempotency di sandbox** (langsung ke API doit.id; database ikatan.live tidak tersentuh; skrip `scratchpad/doit/idem.sh`).
  1. POST pertama dengan key A → **201**, `pay_dmYn7pmjUIraz5iu`, pending, 10.000.
  2. POST yang sama dengan key A → **200**, id **sama**, dengan `created_at` yang sama. Tidak ada transaksi baru.
  3. Key A dengan body berbeda (amount 20.000) → **200** dan tetap payment lama (10.000). doit.id tidak menolak; body baru diabaikan begitu saja.
  4. Body sama dengan key B → **201**, payment baru `pay_LvVvjSqnKArB3dXa`.

  Kedua tagihan uji dibatalkan (200). Dampak untuk kita: key `order-<order_id>` unik per order, dan jumlah order tidak pernah berubah. Jadi request yang diulang (misalnya setelah timeout) aman dan tidak membuat tagihan ganda. Poin 3 berarti jumlah baru tidak boleh dikirim dengan key lama, dan kode kita memang tidak melakukannya.

- 2026-12-29 09:08 WIB (tag 20261229090829): Akses mode uji = **approval**. Pengguna biasa boleh bayar sandbox, tapi order masuk `review` sampai admin menyetujui. Alur lengkap sudah dicoba di lokal dengan Playwright (pembeli bayar → review → admin Setujui → undangan aktif, tanpa error halaman).

- 2026-12-28 23:40Z+7 (tag 20261228233936): Pengamanan. Mode uji hanya untuk admin (default); `ConfirmDoitPaid` memeriksa status, referensi, dan jumlah dari data doit.id sendiri; batas buat order; tagihan yatim dibatalkan. Dicek: halaman bayar sandbox doit.id (`/p/…`) **tidak** punya tombol simulasi publik, jadi "Simulasikan lunas" hanya ada di portal merchant.

- 2026-12-28 16:12Z: E2E sandbox berhasil. User membayar dari halaman Bayar lalu klik "Simulasikan lunas" di portal. Webhook `payment.paid` masuk (sandbox, signature OK, "order lunas"), order `doit_sandbox` → paid, dan halaman Bayar berubah jadi lunas sendiri.

- 2026-12-28 16:09Z: Sandbox aktif. Key diterima (`GET /v1/payments` 200). Tagihan uji langsung ke API (`IKT-selftest-…`, 10.000) dibuat lalu dibatalkan. Hasil cancel berstatus `expired`, lalu doit.id mengirim `payment.expired` bertanda tangan yang tercatat sebagai "sandbox | signature OK". Webhook test bertanda tangan dengan secret asli dijawab 200, sedangkan signature yang diubah ditolak 401. Catatan: sandbox memakai `provider: "mock"` dan `environment: "test"`, dan cancel menghasilkan status `expired` (bukan `cancelled`).

- **28 Des 2026:**
  - Folder kerja dibuat dan dokumentasi dibaca.
  - Integrasi QRIS (backend, frontend, admin) dibuat dan dites dengan server palsu.
  - Migrasi `0006_payment_settings`.
  - Webhook URL: `https://ikatan.live/v1/webhooks/payment/doit`.

## Hal yang tidak dijelaskan di dokumentasi doit.id (dicatat untuk dicek saat uji sandbox)

- Isi persis request `webhook.test` dan tombol "Uji webhook". Kita menolak signature salah dengan **401**.
- Alamat IP pengirim webhook. Tidak dipakai untuk allowlist; keamanan mengandalkan HMAC dan cek ulang status.
- Batas toleransi waktu `t` di signature. Kita tidak membatasi, karena pemrosesan idempoten dan status selalu dicek ulang.
- Berapa lama `Idempotency-Key` disimpan doit.id. (Perilakunya sudah teruji: key yang sama mengembalikan payment yang sama walau body-nya berbeda. Masa simpannya belum diketahui; tidak masalah bagi kita karena setiap order memakai key baru.)
