'use client'
import { useEffect, useState } from 'react'
import { THEMES, type Collection, type Theme } from '@/components/invitation/themes'

/**
 * The live theme catalogue: static design data from themes.ts, with tier, collection and
 * visibility taken from the database (editable in Admin → Tema & tier). Until the API
 * answers (or if it fails) the static list is used.
 */
type Row = { slug: string; tier: Theme['tier']; collection: Collection }
let cache: Theme[] | null = null
let pending: Promise<Theme[]> | null = null

function merge(rows: Row[]): Theme[] {
  const by = new Map(rows.map((r) => [r.slug, r]))
  return THEMES.filter((t) => by.has(t.slug)).map((t) => {
    const r = by.get(t.slug)!
    return { ...t, tier: r.tier, collection: r.collection }
  })
}

export function loadCatalog(): Promise<Theme[]> {
  if (cache) return Promise.resolve(cache)
  pending ??= fetch('/v1/templates', { credentials: 'same-origin' })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((j: { templates: Row[] }) => (cache = j.templates.length ? merge(j.templates) : THEMES))
    .catch(() => { pending = null; return THEMES })
  return pending
}

export function useCatalog(): Theme[] {
  const [list, setList] = useState<Theme[]>(cache || THEMES)
  useEffect(() => {
    let live = true
    loadCatalog().then((l) => live && setList(l))
    return () => { live = false }
  }, [])
  return list
}

/** Live tier/collection for one slug (falls back to the static theme). */
export function liveTheme(list: Theme[], t: Theme): Theme {
  return list.find((x) => x.slug === t.slug) || t
}
