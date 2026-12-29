import 'server-only'

export const API_INTERNAL = process.env.API_INTERNAL_URL || 'http://127.0.0.1:8080'

export async function getPublicInvitation(slug: string, g?: string) {
  const q = g ? '?g=' + encodeURIComponent(g) : ''
  const res = await fetch(`${API_INTERNAL}/v1/public/invitations/${encodeURIComponent(slug)}${q}`, { cache: 'no-store' })
  if (res.status === 404) return { state: 'notfound' as const }
  const data = await res.json().catch(() => null)
  if (res.status === 410) return { state: 'expired' as const }
  if (res.status === 403) return { state: 'private' as const }
  if (!res.ok || !data) throw new Error('API error ' + res.status)
  return data as { state: 'ok'; slug: string; template: string; content: any; guest?: { name: string }; rsvp?: { attending: boolean; pax: number }; wishes: any[] }
}

/** Live tier/collection of one theme from the database (null if inactive/unknown or the API is down). */
export async function getCatalogEntry(slug: string): Promise<{ tier: 'classic' | 'premium'; collection: string } | null> {
  try {
    const res = await fetch(`${API_INTERNAL}/v1/templates`, { cache: 'no-store' })
    if (!res.ok) return null
    const j = (await res.json()) as { templates: { slug: string; tier: 'classic' | 'premium'; collection: string }[] }
    return j.templates.find((t) => t.slug === slug) || null
  } catch { return null }
}
