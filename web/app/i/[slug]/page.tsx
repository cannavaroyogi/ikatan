import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import InvitationView from '@/components/invitation/InvitationView'
import { getPublicInvitation } from '@/lib/server'
import { Logo } from '@/components/ui/Logo'
import type { Content } from '@/lib/types'

type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ g?: string }> }

export async function generateMetadata({ params, searchParams }: P): Promise<Metadata> {
  const [{ slug }, { g }] = await Promise.all([params, searchParams])
  const d = await getPublicInvitation(slug, g).catch(() => null)
  if (!d || d.state !== 'ok') return { title: 'Undangan', robots: { index: false, follow: false } }
  const c = d.content as Content
  return {
    title: `Undangan ${c.bride.nickname} & ${c.groom.nickname}`,
    description: d.guest ? `Kepada Yth. ${d.guest.name} — Anda diundang ke pernikahan ${c.bride.nickname} & ${c.groom.nickname}.` : `Pernikahan ${c.bride.nickname} & ${c.groom.nickname}`,
    robots: { index: false, follow: false },
  }
}

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <main style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, textAlign: 'center' }}>
      <Logo />
      <h1 style={{ fontFamily: 'var(--serif)', fontSize: 40, margin: '12px 0 0' }}>{title}</h1>
      <p className="muted" style={{ maxWidth: 420, lineHeight: 1.6, margin: 0 }}>{text}</p>
    </main>
  )
}

export default async function InvitationPage({ params, searchParams }: P) {
  const [{ slug }, { g }] = await Promise.all([params, searchParams])
  const d = await getPublicInvitation(slug, g)
  if (d.state === 'notfound') notFound()
  // an old link (the owner changed it): send guests to the current one, keeping their personal ?g= token
  if (d.state === 'ok' && d.slug !== slug) redirect(`/i/${encodeURIComponent(d.slug)}${g ? '?g=' + encodeURIComponent(g) : ''}`)
  if (d.state === 'expired') return <Notice title="Undangan telah berakhir" text="Masa aktif undangan ini sudah selesai. Terima kasih atas doa dan perhatian Anda." />
  if (d.state === 'private') return <Notice title="Undangan khusus tamu terdaftar" text="Undangan ini bersifat privat. Silakan buka melalui tautan personal yang dikirimkan oleh mempelai." />
  return (
    <div style={{ background: '#1d1d1d' }}>
      <InvitationView template={d.template} content={d.content} guestName={d.guest?.name ?? null} mode="live" slug={d.slug} token={g}
        initialWishes={d.wishes} initialRsvp={d.rsvp ?? null} />
    </div>
  )
}
