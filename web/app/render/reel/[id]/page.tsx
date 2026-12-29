import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { API_INTERNAL } from '@/lib/server'
import ReelFilm from '@/components/invitation/story/ReelFilm'
import type { Content } from '@/lib/types'

// Filmed by the renderer for the story video. Works only with the short-lived token the worker hands out while
// this video is being rendered; anything else is a 404.
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Render', robots: { index: false, follow: false } }

type P = { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }

export default async function RenderReelPage({ params, searchParams }: P) {
  const [{ id }, { t }] = await Promise.all([params, searchParams])
  if (!/^[0-9a-f-]{36}$/.test(id) || !t) notFound()
  const res = await fetch(`${API_INTERNAL}/v1/render/reel/${id}?t=${encodeURIComponent(t)}`, { cache: 'no-store' })
  if (!res.ok) notFound()
  const d = (await res.json()) as { template: string; slug: string; guest_name: string; content: Content }
  return <ReelFilm template={d.template} content={d.content} guestName={d.guest_name} slug={d.slug} host={process.env.PUBLIC_HOST || 'ikatan.live'} />
}
