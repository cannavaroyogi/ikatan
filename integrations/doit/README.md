# Integrasi QRIS doit.id

Folder kerja integrasi pembayaran **QRIS saja** dengan doit.id (PayBridge). Progres dicatat di [`PROGRESS.md`](PROGRESS.md).

- Dokumentasi resmi: https://doit.id/docs/
- Portal: https://pay.doit.id/portal/ (API key, signing secret webhook, transaksi, simulasi lunas sandbox)

## Ringkasan API yang dipakai

| Kebutuhan | Endpoint doit.id | Catatan |
|---|---|---|
| Buat tagihan QRIS | `POST /v1/payments` `{amount, rail:"qris", reference, expires_in, return_url, metadata}` | Wajib `Idempotency-Key`. Kita pakai `order-<order_id>`. `reference` = `IKT-<order_id>`. Tagihan berlaku 1 jam. |
| Cek status | `GET /v1/payments/{id}` | Status: `pending`, `paid`, `refunded`, `expired`, `failed`. |
| QR baru | `POST /v1/payments/{id}/regenerate-qr` | QR dinamis hanya hidup sekitar 10 menit (`qr_content` jadi null), sedangkan tagihannya tetap `pending`. |
| Batalkan | `POST /v1/payments/{id}/cancel` | Dipakai saat pembeli membuat order baru (tagihan lama dibatalkan). |
| Tes key | `GET /v1/payments?limit=1` | Tombol "Tes koneksi" di admin. |

- **Host:** satu untuk semua, `https://pay.doit.id`.
- **Environment:** ditentukan oleh prefix key: `pb_test_…` untuk sandbox, `pb_live_…` untuk production.
- **Auth:** `Authorization: Bearer <key>`.
- **Rate limit:** 120 request per menit per key.

**Webhook:**
- Dikirim sebagai `POST` dengan header `PayBridge-Signature: t=<unix>,v1=<hex>`.
- `v1 = HMAC-SHA256(signing_secret, t + "." + raw_body)`.
- Isi body: `{id: evt_…, type, created_at, data: <objek payment>}`.
- Jenis event: `payment.paid`, `payment.expired`, `refund.succeeded`, `refund.failed`, `webhook.test`, …
- doit.id mencoba ulang setelah 1m, 5m, 15m, 1j, 3j, 6j, 12j, dan 24j.
- MDR QRIS mulai 1 Okt 2026: 0% sampai Rp100.000, 0,70% di atasnya. Biaya ditanggung merchant.

## Cara kerja di ikatan.live

```
Pembeli → POST /v1/invitations/{id}/orders  ─┐  (server menghitung harga)
                                              ├─ mode aktif = sandbox/production → POST pay.doit.id/v1/payments (QRIS)
                                              └─ order disimpan: gateway = doit_sandbox | doit, gateway_ref = pay_…
Pembeli ← GET /v1/invitations/{id}/orders/{oid}/qris  → PNG QR (dibuat ulang otomatis kalau QR 10 menit habis)
doit.id → POST /v1/webhooks/payment/doit  → verifikasi signature → cek ulang GET /v1/payments/{id} → order lunas
```

**Environment dipilih admin** di Admin → **Pembayaran**:
- **Simulasi:** hanya bisa dipilih saat `APP_ENV=development`.
- **Sandbox:** butuh API key `pb_test_…`.
- **Production:** butuh API key `pb_live_…` dan signing secret.

Mode yang dipilih hanya berlaku untuk tagihan baru. Tagihan lama tetap memakai environment tempat ia dibuat.

**Pengaman:**
- Harga selalu dihitung server.
- Webhook hanya diproses kalau signature-nya cocok. Statusnya juga dicek ulang ke doit.id dengan API key kita, dan jumlahnya harus sama dengan order.
- Webhook ganda aman diproses (idempoten).
- Setiap webhook dicatat di tabel `payment_webhook_events`, terlihat di Admin → Pembayaran.
- Sebelum signing secret dipasang, hanya ping `webhook.test` yang dijawab 200, karena doit.id langsung menguji URL saat form disimpan. Event lain ditolak 401.
- Pembayaran sandbox **tidak dihitung** sebagai pendapatan di Ringkasan admin.
- Bayar telat untuk order yang sudah dibatalkan tetap diterima kalau undangan masih membutuhkannya. Kalau tidak, dicatat "perlu refund manual".

## Isian form API key di portal doit.id

| Isian | Nilai |
|---|---|
| Nama aplikasi | `ikatan.live` |
| Webhook URL | `https://ikatan.live/v1/webhooks/payment/doit` |
| Migrasi dari payment gateway existing? | **Tidak, ini integrasi baru** (mode kompatibilitas Duitku/Xendit tidak dipakai) |
| URL callback sistem lama | kosongkan (hanya untuk migrasi Xendit) |
| Cakupan key | "Aplikasi ini saja" |
| Izin | "Tagihan saja" cukup untuk QRIS. Pilih "Penuh" kalau nanti refund mau lewat API. |
| IP diizinkan | Boleh dikosongkan dulu. Kalau diisi, masukkan IP keluar server K3s. |

## Memasang kunci (secret Kubernetes `ikatan-doit`)

Kunci **tidak** disimpan di database atau di repo. Jalankan sendiri, karena nilainya rahasia:

```bash
kubectl -n ikatan create secret generic ikatan-doit \
  --from-literal=sandbox_api_key='pb_test_…' \
  --from-literal=sandbox_webhook_secret='…' 
# nanti untuk production, tambahkan:
#   --from-literal=production_api_key='pb_live_…' --from-literal=production_webhook_secret='…'
# (kalau secret sudah ada: tambahkan --dry-run=client -o yaml | kubectl apply -f -)
kubectl -n ikatan rollout restart deployment/ikatan-api
```

Lalu buka Admin → Pembayaran → klik **Tes koneksi** (sandbox), lalu pilih **Sandbox doit.id**.

## Uji coba sandbox

1. Buat undangan, lalu buka Bayar, pilih paket, dan klik **Lanjut bayar**. QR QRIS akan muncul.
2. Di portal doit.id: Transaksi → pilih baris pembayarannya → **Simulasikan lunas (sandbox)**.
3. doit.id mengirim `payment.paid` ke webhook. Dalam beberapa detik halaman pembeli menampilkan "Pembayaran berhasil" dan undangan bisa diterbitkan.
4. Cek di Admin → Pembayaran → **Webhook masuk**. Statusnya harus "order lunas" dengan signature valid.
5. Uji kedaluwarsa: tagihan berlaku 1 jam. Event `payment.expired` membatalkan order.

## Kode

- `backend/internal/payment/doit.go`: klien HTTP doit.id serta verifikasi dan penandatanganan signature.
- `backend/internal/payment/payment.go`: provider per environment, pembuatan order, dan `MarkPaid`.
- `backend/internal/payment/handlers.go`: endpoint QR, webhook, dan pengaturan admin.
- `backend/migrations/0006_payment_settings.*`: `payment_settings`, `orders.instructions` dan `expires_at`, `payment_webhook_events`.
- `backend/internal/app/payment_test.go`: tes alur lengkap dengan server doit.id palsu.
- `web/components/dashboard/tabs/PaymentTab.tsx` (`QrisSheet`) dan `web/components/admin/PaymentsTab.tsx`.
- `deploy/k8s/20-app.yaml`: env `DOIT_*` dari secret `ikatan-doit` (opsional).
