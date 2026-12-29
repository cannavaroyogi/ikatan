'use client'
/**
 * The page the renderer films for the story video (vertical MP4). It plays the opening camera reel with no on-screen
 * controls and ends on a card with the names, date and the invitation link. The renderer drives it frame by frame
 * through window.__film: seek(u) moves the camera to `u` screens into the reel, end(p) fades the end card in, and
 * tick(ms) advances every CSS animation to a virtual clock so animations play at true speed in the video however
 * long each screenshot takes.
 */
import { useEffect, useMemo, useRef, type CSSProperties } from 'react'
import type { Content } from '@/lib/types'
import { eventStart, longDate, primaryEvent } from '@/lib/format'
import { CameraReel } from './camera'
import { openingReel } from './reel'
import { storyLookOf } from './looks'
import { Heart, Sparkle } from './art'

type Film = {
  screens: number
  music: string | null
  ready: boolean
  seek: (u: number) => Promise<void>
  end: (p: number) => void
  tick: (ms: number) => void
}
declare global {
  interface Window { __film?: Film }
}

const SCRIPT = 'var(--f-yellowtail), cursive'
const BODY = 'var(--f-mali), system-ui, sans-serif'
const frames = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))

export default function ReelFilm({ template, content: c, guestName, slug, host }: { template: string; content: Content; guestName: string; slug: string; host: string }) {
  const L = storyLookOf(template)
  const guest = guestName || null
  const shots = useMemo(() => openingReel(L, c, guest), [L, c, guest])
  const total = shots.reduce((n, s) => n + s.span, 0)
  const root = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const e = primaryEvent(c)
  const date = eventStart(e)

  useEffect(() => {
    const el = root.current!
    const seen = new WeakMap<Animation, number>()
    const film: Film = {
      screens: total,
      music: c.music?.path || null,
      ready: false,
      seek: async (u) => {
        el.scrollTop = u * el.clientHeight
        el.dispatchEvent(new Event('scroll'))
        await frames()
      },
      end: (p) => {
        const s = endRef.current!.style
        s.opacity = String(p)
        s.transform = `scale(${1.04 - 0.04 * p})`
        s.visibility = p > 0 ? 'visible' : 'hidden'
      },
      tick: (ms) => {
        for (const a of document.getAnimations()) {
          if (!seen.has(a)) seen.set(a, ms - Number(a.currentTime ?? 0))
          a.pause()
          a.currentTime = Math.max(0, ms - seen.get(a)!)
        }
      },
    }
    window.__film = film
    // ready once fonts (both are used by captions and the end card, preloaded below) and every image are in
    const imgs = Array.from(document.images).map((im) => (im.complete ? Promise.resolve() : new Promise<void>((r) => { im.onload = im.onerror = () => r() })))
    Promise.all([document.fonts.ready, ...imgs]).then(frames).then(() => { film.ready = true })
    return () => { delete window.__film }
  }, [total, c.music?.path])

  const names = `${c.bride.nickname} & ${c.groom.nickname}`
  const link = `${host}/i/${slug}`
  const center: CSSProperties = { position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '0 28px' }
  return (
    <div ref={root} className={'inv inv-' + L.key} style={{ position: 'relative', height: '100dvh', overflowY: 'auto', overflowX: 'hidden', background: L.paper, color: L.text, fontFamily: BODY, scrollbarWidth: 'none' }}>
      <CameraReel L={L} shots={shots} ready bare />
      {/* end card */}
      <div ref={endRef} style={{ position: 'fixed', inset: 0, zIndex: 5, opacity: 0, visibility: 'hidden', background: `radial-gradient(120% 70% at 50% 40%, ${L.card} 0%, ${L.paper} 60%, ${L.sky[0]} 100%)` }}>
        <div style={center}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 14 }}>
            <Sparkle c={L.gold} s={16} /><Heart c={L.pinkDeep} s={34} /><Sparkle c={L.gold} s={16} />
          </div>
          <div style={{ fontSize: 12, letterSpacing: '0.3em', textTransform: 'uppercase', color: L.text }}>Undangan Pernikahan</div>
          <div style={{ fontFamily: SCRIPT, fontSize: Math.min(60, 560 / Math.max(8, names.length)), lineHeight: 1.1, color: L.ink, margin: '10px 0 8px' }}>{names}</div>
          {e?.date && <div style={{ fontSize: 16, fontWeight: 600, color: L.ink }}>{longDate(e.date)}</div>}
          {date && e?.venue && <div style={{ fontSize: 13, marginTop: 4, opacity: 0.85 }}>{e.venue}</div>}
          {guest && <div style={{ marginTop: 20, fontSize: 13 }}>Kepada Yth.<br /><b style={{ fontSize: 16, color: L.ink }}>{guest}</b></div>}
          <div style={{ marginTop: 26, fontSize: 12, opacity: 0.85 }}>Buka undangan lengkap & konfirmasi kehadiran:</div>
          <div style={{ marginTop: 8, padding: '10px 18px', borderRadius: 999, background: L.ink, color: L.card, fontWeight: 700, fontSize: Math.min(15, 520 / Math.max(20, link.length)), letterSpacing: '0.02em', maxWidth: '100%', overflowWrap: 'anywhere' }}>{link}</div>
        </div>
      </div>
      {/* load both fonts up front so they never swap in mid-video */}
      <div aria-hidden="true" style={{ position: 'fixed', left: -9999, top: 0, opacity: 0 }}>
        <span style={{ fontFamily: SCRIPT }}>{names} Save the date</span><span style={{ fontFamily: BODY, fontWeight: 400 }}>Aa</span><span style={{ fontFamily: BODY, fontWeight: 600 }}>Aa</span><span style={{ fontFamily: BODY, fontWeight: 700 }}>Aa</span>
      </div>
    </div>
  )
}
