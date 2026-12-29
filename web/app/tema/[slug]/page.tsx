import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import InvitationView from '@/components/invitation/InvitationView'
import { THEME_MAP, brideHijab, type ThemeSlug } from '@/components/invitation/themes'
import { SAMPLE, SAMPLE_GUEST, SAMPLE_WISHES } from '@/lib/sample'
import { getCatalogEntry } from '@/lib/server'

type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ gaya?: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const t = THEME_MAP[(await params).slug as ThemeSlug]
  return { title: t ? `Tema ${t.name}` : 'Tema' }
}

export default async function ThemeDemo({ params, searchParams }: P) {
  const t = THEME_MAP[(await params).slug as ThemeSlug]
  if (!t || t.family === 'custom') notFound()
  const premium = ((await getCatalogEntry(t.slug))?.tier ?? t.tier) === 'premium'
  const gaya = (await searchParams).gaya
  const style: 'veil' | 'hijab' | undefined = gaya === 'hijab' || gaya === 'veil' ? gaya : undefined
  const hijab = t.family === 'illus' && brideHijab(t.slug, style)
  const content = t.family === 'illus' && style ? { ...SAMPLE, bride_style: style } : SAMPLE
  return (
    <>
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, height: 56, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '0 12px', background: '#1F2A24', color: '#fff' }}>
        <Link href="/#tema" className="btn btn-sm" style={{ color: '#fff', minHeight: 40 }}>← Semua tema</Link>
        <span className="small" style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.no} · {t.name}{premium ? ' ★' : ''}</span>
        <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {t.family === 'illus' && (
            <span role="group" aria-label="Ilustrasi mempelai wanita" style={{ display: 'flex', background: 'rgba(255,255,255,.12)', borderRadius: 999, padding: 3 }}>
              {([['veil', 'Veil'], ['hijab', 'Hijab']] as const).map(([k, l]) => {
                const on = (k === 'hijab') === hijab
                return <Link key={k} href={`/tema/${t.slug}?gaya=${k}`} aria-current={on ? 'true' : undefined} replace scroll={false} style={{ fontSize: 12, fontWeight: 700, padding: '8px 10px', minHeight: 34, display: 'inline-flex', alignItems: 'center', borderRadius: 999, textDecoration: 'none', background: on ? '#fff' : 'transparent', color: on ? '#1F2A24' : '#fff' }}>{l}</Link>
              })}
            </span>
          )}
          <Link href="/masuk" className="btn btn-gold btn-sm" style={{ minHeight: 40 }}>Pakai</Link>
        </span>
      </div>
      <div style={{ position: 'fixed', top: 56, left: 0, right: 0, bottom: 0 }}>
        <InvitationView key={hijab ? 'h' : 'v'} template={t.slug} content={content} guestName={SAMPLE_GUEST} mode="demo" initialWishes={SAMPLE_WISHES} embedded />
      </div>
    </>
  )
}
