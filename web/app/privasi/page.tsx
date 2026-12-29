import type { Metadata } from 'next'
import { LegalPage } from '@/components/legal/LegalPage'

export const metadata: Metadata = { title: 'Kebijakan privasi' }

export default function Privasi() {
  return (
    <LegalPage title="Kebijakan privasi" updated="14 Desember 2026">
      <p>ikatan.live menghormati data pribadi Anda dan tamu Anda sesuai UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP).</p>
      <h2>Data yang kami kumpulkan</h2>
      <ul>
        <li><b>Akun:</b> email, nama (jika login Google), waktu persetujuan syarat.</li>
        <li><b>Isi undangan:</b> nama mempelai &amp; orang tua, jadwal, lokasi, foto, musik, cerita, dan nomor rekening (hanya jika Anda mengaktifkan amplop digital dan menyetujui penampilannya).</li>
        <li><b>Data tamu:</b> nama dan nomor WhatsApp yang Anda masukkan, RSVP, dan ucapan.</li>
        <li><b>Teknis:</b> alamat IP untuk pembatasan spam dan log audit keamanan.</li>
      </ul>
      <h2>Penggunaan</h2>
      <p>Data hanya dipakai untuk menampilkan undangan, mengirim kode masuk, memproses pembayaran, dan mencegah penyalahgunaan. Kami tidak menjual data dan tidak memakai pelacak iklan.</p>
      <h2>Keamanan</h2>
      <p>Koneksi dienkripsi (HTTPS), sesi disimpan di cookie HttpOnly, metadata lokasi (EXIF) dihapus dari foto, dan tautan tamu memakai token acak yang tidak bisa ditebak. Undangan tidak diindeks mesin pencari.</p>
      <h2>Retensi</h2>
      <p>Undangan aktif sampai 3 bulan setelah tanggal acara. Setelah masa aktif berakhir, data undangan, tamu, RSVP, ucapan, dan foto dihapus otomatis dalam 30 hari. Catatan transaksi disimpan sesuai kewajiban pembukuan dalam bentuk yang tidak lagi terhubung ke akun yang sudah dihapus.</p>
      <h2>Hak Anda</h2>
      <p>Anda dapat mengunduh seluruh data (menu Akun &amp; privasi → Unduh data), memperbaiki isi undangan kapan saja, serta menghapus undangan atau akun beserta seluruh datanya.</p>
      <h2>Tamu undangan</h2>
      <p>Jika Anda tamu dan ingin ucapan Anda dihapus, gunakan tombol &quot;Laporkan&quot; atau hubungi pemilik undangan.</p>
    </LegalPage>
  )
}
