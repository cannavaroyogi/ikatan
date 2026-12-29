import Link from 'next/link'
import { Logo } from '@/components/ui/Logo'

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--cream)' }}>
      <header style={{ borderBottom: '1px solid var(--line)', padding: '14px 24px' }}><Logo /></header>
      <main className="legal" style={{ maxWidth: 760, margin: '0 auto', padding: '48px 24px 80px', lineHeight: 1.75, fontSize: 16 }}>
        <h1 style={{ fontFamily: 'var(--serif)', fontSize: 48, margin: '0 0 6px', lineHeight: 1.05 }}>{title}</h1>
        <p className="small muted">Terakhir diperbarui {updated}</p>
        {children}
        <p style={{ marginTop: 40 }}><Link href="/">← Kembali ke beranda</Link></p>
      </main>
    </div>
  )
}
