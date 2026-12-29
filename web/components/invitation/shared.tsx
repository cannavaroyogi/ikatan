'use client'
import { useEffect, useRef, useState, type CSSProperties, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { eventStart, venueLine } from '@/lib/format'
import type { Content, EventItem } from '@/lib/types'

// ---------- helpers ----------
export function useCountdown(target: Date | null) {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    setNow(Date.now())
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  if (!target || now === null) return null
  const ms = Math.max(0, target.getTime() - now)
  return { d: Math.floor(ms / 864e5), h: Math.floor(ms / 36e5) % 24, m: Math.floor(ms / 6e4) % 60, s: Math.floor(ms / 1e3) % 60, done: ms === 0 }
}

export function Reveal({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && (setShown(true), io.disconnect())), { threshold: 0.12 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return <div ref={ref} className={'reveal' + (shown ? ' in' : '')} style={{ transitionDelay: `${delay}ms`, ...style }}>{children}</div>
}

export function icsFor(c: Content, e: EventItem) {
  const s = eventStart(e)
  if (!s) return ''
  const end = e.end ? eventStart({ ...e, start: e.end }) : null
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const esc = (x: string) => x.replace(/\\/g, '\\\\').replace(/[;,]/g, (m) => '\\' + m).replace(/\n/g, '\\n')
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ikatan.live//ID', 'BEGIN:VEVENT', `UID:${f(s)}@ikatan.live`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(s)}`,
    `DTEND:${f(end && end > s ? end : new Date(s.getTime() + 2 * 36e5))}`, `SUMMARY:${esc(`${e.title} · ${c.bride.nickname} & ${c.groom.nickname}`)}`,
    `LOCATION:${esc(venueLine(e))}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
}

// ---------- icons ----------
export const I = {
  pin: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z" /><circle cx="12" cy="9" r="2.5" /></svg>,
  cal: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>,
  map: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z" /><path d="M9 4v14M15 6v14" /></svg>,
  note: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>,
  mute: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><path d="M2 2l20 20" /></svg>,
  people: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5" /><circle cx="17" cy="9" r="2.5" /><path d="M16 14.6c2.6.2 4.6 2 5.4 5.4" /></svg>,
  img: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-9 9" /></svg>,
  check: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 11l3 3 8-8" /><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" /></svg>,
  chat: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>,
  gift: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="8" width="18" height="13" rx="1" /><path d="M12 8v13M3 12h18M12 8S10 3 7.5 4 9 8 12 8zm0 0s2-5 4.5-4S15 8 12 8z" /></svg>,
  flag: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 21V4h12l-2 4 2 4H4" /></svg>,
}

/** Uploaded photos have a generated `_t` thumbnail; demo/static assets don't. */
export const thumbOf = (src: string) => (src.startsWith('/media/') ? src.replace(/\.jpg$/, '_t.jpg') : src)

/** Fullscreen photo viewer: swipe, arrows, Esc. */
export function Lightbox({ photos, idx, setIdx }: { photos: string[]; idx: number; setIdx: Dispatch<SetStateAction<number | null>> }) {
  const n = photos.length
  const startX = useRef<number | null>(null)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIdx(null)
      if (e.key === 'ArrowRight') setIdx((i) => (i === null ? i : (i + 1) % n))
      if (e.key === 'ArrowLeft') setIdx((i) => (i === null ? i : (i - 1 + n) % n))
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [n, setIdx])
  return (
        <div role="dialog" aria-modal="true" aria-label="Galeri foto" onClick={() => setIdx(null)}
          onPointerDown={(e) => { startX.current = e.clientX }}
          onPointerUp={(e) => { if (startX.current !== null && Math.abs(e.clientX - startX.current) > 40) { e.stopPropagation(); setIdx((i) => i === null ? i : (i + (e.clientX < startX.current! ? 1 : -1) + n) % n) } startX.current = null }}
          style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(10,10,10,0.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <img key={idx} className="fade-zoom" src={photos[idx]} alt={`Foto ${idx + 1}`} onClick={(e) => e.stopPropagation()} style={{ maxWidth: '100%', maxHeight: '86vh', borderRadius: 8, boxShadow: '0 20px 60px rgba(0,0,0,0.5)' }} />
          <button aria-label="Tutup" onClick={() => setIdx(null)} style={lbBtn({ top: 16, right: 16 })}>✕</button>
          {n > 1 && <>
            <button aria-label="Sebelumnya" onClick={(e) => { e.stopPropagation(); setIdx((idx - 1 + n) % n) }} style={lbBtn({ left: 12, top: '50%' })}>‹</button>
            <button aria-label="Berikutnya" onClick={(e) => { e.stopPropagation(); setIdx((idx + 1) % n) }} style={lbBtn({ right: 12, top: '50%' })}>›</button>
          </>}
          <span style={{ position: 'absolute', bottom: 18, color: '#fff', fontSize: 14 }}>{idx + 1} / {n}</span>
        </div>
  )
}
const lbBtn = (p: CSSProperties): CSSProperties => ({ position: 'absolute', width: 48, height: 48, borderRadius: 999, border: 0, background: 'rgba(255,255,255,0.15)', color: '#fff', fontSize: 24, cursor: 'pointer', ...p })
