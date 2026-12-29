import type { Metadata } from 'next'
import { LegalPage } from '@/components/legal/LegalPage'

export const metadata: Metadata = { title: 'Syarat layanan' }

export default function Syarat() {
  return (
    <LegalPage title="Syarat layanan" updated="14 Desember 2026">
      <h2>Paket &amp; pembayaran</h2>
      <ul>
        <li><b>Basic (Rp25.000):</b> tema klasik &amp; foto editorial, maksimal 3 kali revisi setelah terbit pertama.</li>
        <li><b>Premium (Rp75.000):</b> semua tema termasuk 3D &amp; pixel, revisi tanpa batas, undangan privat.</li>
        <li>Upgrade Basic → Premium: Rp50.000 (selisih harga).</li>
        <li>Pembayaran berlaku untuk satu undangan dan bukan langganan.</li>
      </ul>
      <h2>Revisi</h2>
      <p>Satu revisi = satu kali menerbitkan ulang undangan yang sudah aktif. Mengedit draf dan pratinjau tidak dihitung. Terbit pertama setelah pembayaran tidak dihitung.</p>
      <h2>Masa aktif</h2>
      <p>Undangan dapat dibuka sampai 3 bulan setelah tanggal acara pertama, lalu dinonaktifkan dan datanya dihapus sesuai Kebijakan Privasi.</p>
      <h2>Konten</h2>
      <p>Anda bertanggung jawab atas isi undangan dan memastikan memiliki hak atas foto dan musik yang diunggah. Konten yang melanggar hukum, mengandung kebencian, atau melanggar hak pihak lain dapat dihapus.</p>
      <h2>Pengembalian dana</h2>
      <p>Pengembalian dana dapat diajukan bila layanan tidak dapat digunakan karena kesalahan kami. Undangan yang dananya dikembalikan akan dinonaktifkan.</p>
    </LegalPage>
  )
}
