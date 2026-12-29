'use client'
/**
 * Camera reel: the illustrated part of a Motion Story played like the business team's video. Each shot is a
 * "world" bigger than the screen; while the guest scrolls, the stage stays pinned and a virtual camera travels
 * across the world (pan, tilt, zoom in/out), layers move at different depths (parallax), actors walk along
 * paths, and captions fade in and out. Scrolling back rewinds it. Everything is driven from one rAF per scroll
 * event writing transforms straight to the DOM (no React re-render per frame).
 *
 * A reel is data, not code: see reel.tsx. To change a shot, edit its camera keys, layers, actors and captions.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { StoryLook } from './looks'

/** A camera position at shot progress `at` (0..1): look at world point x,y; zoom 1 = the world just covers the screen. */
export type CamKey = { at: number; x: number; y: number; zoom: number }
/** A world layer. depth 1 moves with the world; <1 is further away (slower), >1 is closer (faster). */
export type Layer = { depth: number; node: ReactNode }
/** Something that travels along a path in world units while the guest scrolls (drawn around its own 0,0). */
export type Actor = { path: { at: number; x: number; y: number; r?: number; s?: number }[]; node: ReactNode; walk?: boolean }
/** Something whose look follows a window of the shot: t goes 0→1 between from and to. */
export type Tween = { from: number; to: number; node: ReactNode; apply: (el: HTMLElement, t: number) => void }
/** Screen-space text shown between from and to (shot progress). */
export type Caption = { from: number; to: number; place: 'top' | 'center' | 'bottom'; node: ReactNode }
export type Shot = {
  key: string
  label: string
  span: number // how many screen-heights of scrolling this shot lasts
  world: { w: number; h: number }
  cam: CamKey[]
  layers: Layer[]
  actors?: Actor[]
  tweens?: Tween[]
  captions?: Caption[]
}

const FADE = 0.45 // screens of overlap while one shot dissolves into the next
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

function along<K extends { at: number }>(keys: K[], p: number): [K, K, number] {
  if (p <= keys[0].at) return [keys[0], keys[0], 0]
  for (let i = 1; i < keys.length; i++) {
    if (p <= keys[i].at) {
      const a = keys[i - 1], b = keys[i]
      return [a, b, b.at === a.at ? 1 : ease((p - a.at) / (b.at - a.at))]
    }
  }
  const last = keys[keys.length - 1]
  return [last, last, 0]
}

export function useReducedMotion() {
  const [r, setR] = useState(false)
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setR(m.matches)
    on()
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return r
}

/** `bare` drops the on-screen controls (progress, hint, Putar) and the walk-cycle idle timer: used when the reel is
 * filmed frame by frame for the story video, where real time between frames means nothing. */
export function CameraReel({ id, L, shots, ready, hint: showHint = true, bare = false }: { id?: string; L: StoryLook; shots: Shot[]; ready: boolean; hint?: boolean; bare?: boolean }) {
  const reel = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const hint = useRef<HTMLDivElement>(null)
  const readyRef = useRef(ready)
  const [playing, setPlaying] = useState(false)
  const play = useRef<{ on: boolean; stop: () => void }>({ on: false, stop: () => {} })
  readyRef.current = ready
  const total = shots.reduce((n, s) => n + s.span, 0)

  useEffect(() => {
    const r = reel.current, st = stage.current
    if (!r || !st) return
    const root = r.closest('.inv') as HTMLElement | null
    const embedded = !!root && getComputedStyle(root).overflowY === 'auto'
    const scroller: HTMLElement | Window = embedded && root ? root : window
    const starts: number[] = []
    shots.reduce((n, s, i) => ((starts[i] = n), n + s.span), 0)
    const q = (sel: string) => Array.from(st.querySelectorAll<HTMLElement>(sel))
    const shotEls = q('[data-shot]')
    const walkers = new Map<HTMLElement, string>()
    let raf = 0

    const frame = () => {
      raf = 0
      const vw = st.clientWidth, vh = st.clientHeight
      if (!vw || !vh) return
      const topOf = embedded && root ? root.getBoundingClientRect().top : 0
      const u = (topOf - r.getBoundingClientRect().top) / vh // screens scrolled into the reel
      if (bar.current) bar.current.style.transform = `scaleX(${clamp(u / total)})`
      if (hint.current) hint.current.style.opacity = readyRef.current && u < 0.12 ? '1' : '0'
      shots.forEach((s, i) => {
        const el = shotEls[i]
        const begin = starts[i], end = begin + s.span
        // dissolve: a shot fades in over the last FADE screens of the previous one, which fades out meanwhile
        const fadeIn = i === 0 ? 1 : clamp((u - (begin - FADE)) / FADE)
        const fadeOut = i === shots.length - 1 ? 0 : clamp((u - (end - FADE)) / FADE)
        const op = fadeIn * (1 - fadeOut)
        const shown = op > 0.001
        el.style.display = shown ? '' : 'none'
        el.style.opacity = String(op)
        if (!shown) return
        if (readyRef.current && op > 0.2) el.classList.add('in')
        const p = clamp((u - begin) / s.span)
        // camera
        const [a, b, t] = along(s.cam, p)
        const zoom = Math.exp(lerp(Math.log(a.zoom), Math.log(b.zoom), t))
        const s0 = Math.max(vw / s.world.w, vh / s.world.h)
        const sc = s0 * zoom
        const hw = vw / (2 * sc), hh = vh / (2 * sc)
        let cx = lerp(a.x, b.x, t), cy = lerp(a.y, b.y, t)
        cx = s.world.w > 2 * hw ? clamp(cx, hw, s.world.w - hw) : s.world.w / 2
        cy = s.world.h > 2 * hh ? clamp(cy, hh, s.world.h - hh) : s.world.h / 2
        const world = el.querySelector<HTMLElement>('[data-world]')!
        world.style.transform = `translate3d(${vw / 2 - cx * sc}px,${vh / 2 - cy * sc}px,0) scale(${sc})`
        world.querySelectorAll<HTMLElement>('[data-depth]').forEach((ly) => {
          const dp = Number(ly.dataset.depth)
          if (dp === 1) return
          const k = Math.pow(zoom, (dp - 1) * 0.6)
          const ox = (cx - s.world.w / 2) * (1 - dp), oy = (cy - s.world.h / 2) * (1 - dp)
          ly.style.transform = `translate(${cx}px,${cy}px) scale(${k}) translate(${-cx + ox}px,${-cy + oy}px)`
        })
        // actors
        el.querySelectorAll<HTMLElement>('[data-actor]').forEach((ac) => {
          const path = s.actors![Number(ac.dataset.actor)].path
          const [pa, pb, pt] = along(path, p)
          const x = lerp(pa.x, pb.x, pt), y = lerp(pa.y, pb.y, pt)
          const pos = `${x.toFixed(1)},${y.toFixed(1)}`
          ac.style.transform = `translate(${x}px,${y}px) rotate(${lerp(pa.r || 0, pb.r || 0, pt)}deg) scale(${lerp(pa.s ?? 1, pb.s ?? 1, pt)})`
          if (ac.dataset.walk) ac.classList.toggle('st-walking', walkers.get(ac) !== undefined && walkers.get(ac) !== pos)
          walkers.set(ac, pos)
        })
        el.querySelectorAll<HTMLElement>('[data-tween]').forEach((tw) => {
          const w = s.tweens![Number(tw.dataset.tween)]
          w.apply(tw, ease(clamp((p - w.from) / (w.to - w.from))))
        })
        // captions
        el.querySelectorAll<HTMLElement>('[data-cap]').forEach((cp) => {
          const c = s.captions![Number(cp.dataset.cap)]
          const o = Math.min(clamp((p - c.from) / 0.05), c.to >= 1 ? 1 : clamp((c.to - p) / 0.05))
          cp.style.opacity = String(o)
          cp.style.transform = `translateY(${(1 - o) * 16}px)`
          cp.style.visibility = o > 0.01 ? 'visible' : 'hidden'
          if (readyRef.current) cp.classList.toggle('in', o > 0.5 || (cp.classList.contains('in') && o > 0.01))
        })
      })
      // stop the walk cycle once the guest stops scrolling
      if (!bare) {
        clearTimeout(idle)
        idle = window.setTimeout(() => walkers.forEach((_, ac) => ac.classList.remove('st-walking')), 160)
      }
    }
    let idle = 0
    const req = () => { if (!raf) raf = requestAnimationFrame(frame) }
    req()
    scroller.addEventListener('scroll', req, { passive: true })
    window.addEventListener('resize', req)
    const ro = new ResizeObserver(req)
    ro.observe(st)

    // auto-play: glide through the reel like a video; any touch, wheel or key hands control back
    let ap = 0
    const stop = () => { cancelAnimationFrame(ap); ap = 0; play.current.on = false; setPlaying(false) }
    const glide = () => {
      const vh = st.clientHeight
      const topOf = embedded && root ? root.getBoundingClientRect().top : 0
      const u = (topOf - r.getBoundingClientRect().top) / vh
      if (u >= total) return stop()
      const step = vh / 190 // ≈3.2 s per screen at 60 fps
      if (embedded && root) root.scrollTop += step
      else window.scrollBy(0, step)
      ap = requestAnimationFrame(glide)
    }
    play.current = {
      on: false,
      stop,
    }
    ;(play.current as unknown as { start: () => void }).start = () => {
      const topOf = embedded && root ? root.getBoundingClientRect().top : 0
      const off = r.getBoundingClientRect().top - topOf
      if (off > 1 || off < -total * st.clientHeight + 2) {
        // bring the reel to the top first
        if (embedded && root) root.scrollTop += off
        else window.scrollBy(0, off)
      }
      play.current.on = true
      setPlaying(true)
      ap = requestAnimationFrame(glide)
    }
    const interrupt = () => { if (play.current.on) stop() }
    const evs = ['wheel', 'touchstart', 'keydown'] as const
    evs.forEach((e) => (scroller === window ? window : root!).addEventListener(e, interrupt, { passive: true }))

    return () => {
      cancelAnimationFrame(raf)
      cancelAnimationFrame(ap)
      clearTimeout(idle)
      scroller.removeEventListener('scroll', req)
      window.removeEventListener('resize', req)
      ro.disconnect()
      evs.forEach((e) => (scroller === window ? window : root!).removeEventListener(e, interrupt))
    }
  }, [shots, total, bare])

  // once the cover goes, mark the first shot so its entrance plays
  useEffect(() => {
    if (!ready) return
    window.dispatchEvent(new Event('resize'))
  }, [ready])

  const capPlace = (pl: Caption['place']): CSSProperties =>
    pl === 'top' ? { top: 'max(118px, 15%)' } : pl === 'bottom' ? { bottom: 104 } : { top: '50%', marginTop: -60 }

  return (
    <div ref={reel} id={id} className="st-reel" style={{ position: 'relative', height: `calc(var(--st-h, 100svh) * ${total + 1})` }}>
      <div ref={stage} style={{ position: 'sticky', top: 0, height: 'var(--st-h, 100svh)', overflow: 'hidden' }}>
        {shots.map((s, i) => (
          <section key={s.key} data-shot={s.key} aria-label={s.label} className="st-scene" style={{ position: 'absolute', inset: 0, opacity: i ? 0 : 1, display: i ? 'none' : undefined }}>
            <div data-world="" style={{ position: 'absolute', left: 0, top: 0, width: s.world.w, height: s.world.h, transformOrigin: '0 0' }}>
              {s.layers.map((ly, k) => (
                <div key={k} data-depth={ly.depth} style={{ position: 'absolute', inset: 0, transformOrigin: '0 0', pointerEvents: 'none' }}>{ly.node}</div>
              ))}
              {s.tweens?.map((tw, k) => <div key={'t' + k} data-tween={k} style={{ position: 'absolute', left: 0, top: 0 }}>{tw.node}</div>)}
              {s.actors?.map((ac, k) => (
                <div key={'a' + k} data-actor={k} data-walk={ac.walk ? '1' : undefined} className="st-actor" style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0 }}>{ac.node}</div>
              ))}
            </div>
            {s.captions?.map((c, k) => (
              <div key={'c' + k} data-cap={k} className="st-scene st-cap" style={{ position: 'absolute', left: 0, right: 0, padding: '0 26px', textAlign: 'center', opacity: 0, visibility: 'hidden', pointerEvents: 'none', ...capPlace(c.place) }}>{c.node}</div>
            ))}
          </section>
        ))}
        {/* progress + scroll hint + autoplay */}
        {!bare && <>
        <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 3, background: `${L.ink}1A` }}>
          <div ref={bar} style={{ height: '100%', background: L.ink, transformOrigin: '0 0', transform: 'scaleX(0)' }} />
        </div>
        {showHint && <div ref={hint} aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 104, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, color: L.ink, fontSize: 12, letterSpacing: '0.18em', textTransform: 'uppercase', opacity: 0, transition: 'opacity .4s', pointerEvents: 'none' }}>
          <span>Gulir pelan-pelan</span>
          <svg className="st-bob" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 9l6 6l6-6" /></svg>
        </div>}
        <button type="button" onClick={() => (playing ? play.current.stop() : (play.current as unknown as { start: () => void }).start())}
          aria-label={playing ? 'Jeda putar otomatis' : 'Putar otomatis seperti video'}
          style={{ position: 'absolute', right: 14, top: 'max(70px, 9%)', minHeight: 40, padding: '0 14px', borderRadius: 999, border: `1.5px solid ${L.ink}44`, background: `${L.card}E6`, color: L.ink, fontFamily: 'inherit', fontWeight: 600, fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', boxShadow: `0 6px 16px ${L.ink}1F` }}>
          {playing
            ? <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1.5" /><rect x="14" y="4" width="5" height="16" rx="1.5" /></svg>
            : <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z" /></svg>}
          {playing ? 'Jeda' : 'Putar'}
        </button>
        </>}
      </div>
    </div>
  )
}
