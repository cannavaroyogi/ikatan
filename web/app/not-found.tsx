import Link from 'next/link'
import { Logo } from '@/components/ui/Logo'

export default function NotFound() {
  return (
    <main style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, textAlign: 'center' }}>
      <Logo />
      <h1 style={{ fontFamily: 'var(--serif)', fontSize: 44, margin: '12px 0 0' }}>Halaman tidak ditemukan</h1>
      <p className="muted" style={{ margin: 0 }}>Tautan mungkin salah ketik atau undangan sudah dihapus.</p>
      <Link href="/" className="btn btn-primary">Ke beranda</Link>
    </main>
  )
}
