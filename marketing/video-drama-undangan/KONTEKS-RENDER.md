# Konteks untuk agent: render HD video Ikatan.live di PC Windows (RTX 4060)

Baca file ini sampai habis sebelum mulai, lalu `NARASI.md` (naskah dan aturan brief). Balas pemilik dalam Bahasa Indonesia.

## Tujuan

Video promosi 40 detik, vertikal **1080×1920, 30 fps**, H.264 + AAC, tajam di layar HP, dengan suara Rani dan Dimas
serta mulut yang bergerak mengikuti suara. Hasil akhir: `hasil/ikatan-40dtk-hd.mp4`.

## Keadaan sekarang

- 11 adegan sudah selesai dianimasikan dan disetujui pemilik lewat pratinjau: https://claude.ai/artifact/Jk5L2iejSKrT1bndrHpH94
- Pratinjau itu blur di HP karena dirender 360×640 lalu diperbesar. **Render ulang semua frame; jangan memperbesar video lama.**
- Rani **berhijab** (keputusan pemilik). Versi rambut panjang hanya arsip.
- Suara **belum ada**. Pemilik menolak contoh TTS Kokoro karena tidak terdengar seperti orang Indonesia.
- Render di server Linux dihentikan: hanya CPU 2 inti, dan server itu juga menjalankan layanan produksi. Jangan render di sana.

## Isi paket

| File | Fungsi |
|---|---|
| `NARASI.md` | Brief dan naskah, sumber utama |
| `suara/NASKAH-REKAMAN.md` | Naskah per orang dengan batas durasi |
| `3d/karakter.py` | Geometri, material, rig, ekspresi, studio |
| `3d/adegan.py` | Set, properti, animasi, kamera 11 adegan; perintah render |
| `3d/bangun.py` | Membuat `RaniHijab.blend`, `Dimas.blend`, `Rani.blend` |
| `3d/suara.py` | Potongan rekaman menjadi `narasi.wav` + `bicara.json` (gerak mulut) |
| `3d/susun.py` | Frame + suara + teks layar + subtitle menjadi MP4 |
| `3d/aset.py` | Ekspor GLB dan lembar karakter (tidak diperlukan untuk video) |
| `3d/font/` | Cormorant Garamond dan Plus Jakarta Sans |

Aplikasi Blender tidak perlu dipasang: skrip memakai Blender sebagai modul Python (`bpy`).

## 1. Persiapan (PowerShell, dari folder ini)

Perlu **Python 3.11** (bpy 4.5 tidak jalan di versi lain) dan driver NVIDIA terbaru.

```powershell
py -3.11 -m venv venv
.\venv\Scripts\Activate.ps1
pip install "bpy>=4.5,<4.6" --extra-index-url https://download.blender.org/pypi/
pip install scikit-image scipy pillow imageio-ffmpeg "numpy<2"
$env:PYTHONUTF8 = "1"
nvidia-smi
python 3d/bangun.py kar
```

`bangun.py` harus mencetak `OK` tiga kali. Ketiga karakter dipakai: figur abu-abu di adegan 2 memakai `Rani.blend`.

## 2. Uji GPU dan kecepatan

```powershell
mkdir frame -Force
$env:FPS_OUT="30"; $env:SPP="96"; $env:UKURAN="1080x1920"; $env:PERANGKAT="OPTIX"
$env:FRAME="20-22"; python 3d/adegan.py 4 final frame/04 kar
Remove-Item Env:FRAME
```

- Harus muncul `GPU ['NVIDIA GeForce RTX 4060 ...']`. Kalau OptiX gagal, coba `PERANGKAT=CUDA`.
- Buka gambarnya. Lalu hitung perkiraan total: detik per frame × 1200, dan sampaikan ke pemilik sebelum render penuh.
- Frame pertama lebih lama karena kernel GPU dikompilasi. Pakai frame ke-2 dan ke-3 untuk perkiraan.
- Kalau terlalu lama, turunkan `SPP` ke 64 atau 48 dulu. Jangan turunkan resolusi.
- `DENOISE=OPTIX` mempercepat denoise, tetapi bandingkan ketajamannya dulu.

## 3. Render adegan yang tidak menunggu suara

Adegan **3, 4, 6, 8**: tidak ada karakter yang berbicara di layar.

```powershell
foreach ($n in 4,3,8,6) { python 3d/adegan.py $n final ("frame/{0:d2}" -f $n) kar }
```

Aman dihentikan dan diulang: frame yang sudah ada dilewati. Akibatnya, **kalau skrip, SPP, atau suara berubah,
frame lama adegan itu harus dipindahkan dulu**, kalau tidak hasilnya tercampur.

| Adegan | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | Total |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Frame (30 fps) | 90 | 60 | 45 | 45 | 90 | 180 | 150 | 150 | 150 | 90 | 150 | 1200 |

## 4. Suara (perlu pemilik)

Tanyakan pilihannya; jangan memutuskan sendiri:

1. **Rekaman asli** (disarankan): `suara/rani.m4a` dan `suara/dimas.m4a`, mengikuti `suara/NASKAH-REKAMAN.md`.
2. **Azure Speech** `id-ID-GadisNeural` dan `id-ID-ArdiNeural`: perlu akun dan kunci pemilik; naskah dikirim ke Microsoft.
3. **Chatterbox Bahasa Indonesia** lokal di GPU: `grandhigh/Chatterbox-TTS-Indonesian` (Apache 2.0). Kualitas belum
   pernah diuji. Pakai venv terpisah. Jangan meniru suara orang tanpa izinnya.

Jangan memakai Piper `id_ID-news_tts`: datanya berlisensi nonkomersial. Beri contoh pendek ke pemilik untuk dinilai dulu.

Potong rekaman per nomor, buang hening di awal dan akhir, simpan di `suara/potongan/` dengan nama
`1 2 3 4 5 6 7 8 9a 9b 10 11a 11b` (.wav, .m4a, atau .mp3), lalu:

```powershell
python 3d/suara.py suara/potongan
```

Semua baris harus `ok`. Kalau ada `KEPANJANGAN`, rekam ulang atau percepat paling banyak 10%. Hasilnya
`3d/narasi.wav` dan `3d/bicara.json`; yang kedua dibaca otomatis oleh `adegan.py`.

## 5. Render adegan berdialog

Sesudah `bicara.json` ada: **1, 2, 5, 7, 9, 10, 11**. Cek dulu gerak mulut dengan potongan kecil, misalnya
`FRAME=0-60`, `UKURAN=360x640`, `SPP=16`, ke folder lain (`cek/`), lalu render penuh:

```powershell
foreach ($n in 5,1,2,7,9,10,11) { python 3d/adegan.py $n final ("frame/{0:d2}" -f $n) kar }
```

Kalau pemilik ingin video tanpa suara, langkah 4 boleh dilewati; mulut memakai ekspresi biasa.

## 6. Gabungkan

```powershell
$env:FPS="30"; $env:CRF="17"
python 3d/susun.py frame hasil 3d/narasi.wav
```

Tanpa suara, hilangkan argumen terakhir. Untuk mengecek satu adegan: `$env:ADEGAN="4"` (hapus lagi sesudahnya).
Musik dan efek suara belum ada; daftarnya di `NARASI.md`. Pakai hanya musik yang lisensinya jelas untuk iklan.

## 7. Periksa sebelum menyerahkan

- Ukuran 1080×1920, 30 fps, 40 detik, ada audio, dan tajam saat dibuka layar penuh di HP.
- Lihat beberapa frame tiap adegan: Rani berhijab di 1, 2, 7, 9, 11; tidak ada frame hitam atau hilang; teks tidak menutup wajah.
- Mulut bergerak hanya pada karakter yang sedang bicara (adegan 9 dan 11: Rani dulu, lalu Dimas).
- Teks sesuai naskah: "Bapak Bubi" di adegan 3 **memang sengaja salah**; Rp50.000 dicoret, Rp25.000.
- Katakan apa adanya kalau ada yang belum diperiksa. Suara hanya bisa dinilai pemilik.

## Catatan teknis

- Animasi dikunci di 12 frame per detik. Mode `final` mengambil frame antara lewat subframe, jadi angka frame di
  dalam `adegan.py` tetap satuan 12 fps. Jangan ubah `FPS = 12`.
- `cepat()` hanya untuk pratinjau CPU; mode `final` tidak memakainya.
- Tema di layar HP masih contoh. Rekaman tema asli Ikatan.live akan lebih baik kalau pemilik menyediakannya.
- Jangan menambah klaim produk di luar daftar di `NARASI.md`, dan jangan memakai logo WhatsApp asli.
- Jangan commit `venv/`, `kar/`, `frame/`, `cek/`, atau rekaman suara. Commit dan push hanya kalau pemilik meminta.

## Yang sudah dan belum diuji

- **Sudah, di Linux dengan CPU:** `bangun.py` (RaniHijab, Dimas), mode `final` ukuran kecil, gerak mulut, `suara.py`, dan
  `susun.py` dengan audio.
- **Belum:** Windows, OptiX/RTX 4060, dan render 1080×1920 dengan mode `final`. Mulailah dari langkah 2.
