'use client'
// "Desain Sendiri": the couple brings their own invitation, a video or an HTML page, and we put it online with
// the same guest name, RSVP, wishes and gifts as our themes. Video: our cover (the tap that lets the sound play),
// then a full-screen player with play/pause, a seek bar and mute. HTML: their page in a sandboxed iframe (it runs
// in an opaque origin, see backend/internal/upload/site.go), with our RSVP & wishes in a sheet over it.
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { I } from './shared'
import type { Theme } from './themes'
import type { CoverProps } from './covers/types'
import { longDate, primaryEvent } from '@/lib/format'
import type { Content } from '@/lib/types'

const PLAY = <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" /></svg>
const PAUSE = <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5.5" y="4" width="4.5" height="16" rx="1.2" /><rect x="14" y="4" width="4.5" height="16" rx="1.2" /></svg>
const SOUND = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4z" fill="currentColor" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></svg>
const MUTED = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4z" fill="currentColor" /><path d="M16 9l6 6M22 9l-6 6" /></svg>
const REPLAY = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>

const mmss = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00')

/** Cover for the video variant (and the thumbnail of both custom templates). */
export function CustomCover({ c, guest, onOpen, html }: CoverProps & { html?: boolean }) {
  const e = primaryEvent(c)
  const poster = c.custom?.poster
  return (
    <div style={{ position: 'relative', height: '100%', minHeight: '100%', overflow: 'hidden', background: html ? '#2F4A3A' : '#14110F', color: '#F6F1EA', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '48px 28px' }}>
      {poster && <img src={poster} alt="" aria-hidden="true" style={{ position: 'absolute', inset: -30, width: 'calc(100% + 60px)', height: 'calc(100% + 60px)', objectFit: 'cover', filter: 'blur(18px) brightness(0.45)' }} />}
      {!poster && <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: html ? 'radial-gradient(120% 80% at 50% 0%, #4C6B58 0%, #2F4A3A 60%, #1E3328 100%)' : 'radial-gradient(120% 80% at 50% 10%, #3A2F27 0%, #14110F 70%)' }} />}
      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, maxWidth: 360 }}>
        <div style={{ width: 64, height: 64, borderRadius: 999, border: '1.5px solid rgba(246,241,234,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#E9D3A8' }}>
          {html ? <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16" /></svg> : PLAY}
        </div>
        <div style={{ fontSize: 12, letterSpacing: '0.28em', textTransform: 'uppercase', opacity: 0.85 }}>Undangan Pernikahan</div>
        <div style={{ fontFamily: 'var(--f-cormorant)', fontStyle: 'italic', fontSize: 46, lineHeight: 1.1 }}>{c.bride.nickname} &amp; {c.groom.nickname}</div>
        {e?.date && <div style={{ fontSize: 14, opacity: 0.85 }}>{longDate(e.date)}</div>}
        {guest && (
          <div style={{ marginTop: 10, fontSize: 13, opacity: 0.9 }}>
            Kepada Yth.
            <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>{guest}</div>
          </div>
        )}
        <button onClick={onOpen} style={{ marginTop: 16, border: 0, borderRadius: 999, padding: '13px 26px', background: '#E9D3A8', color: '#14110F', fontWeight: 800, fontSize: 15, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 10, boxShadow: '0 10px 30px rgba(0,0,0,0.35)' }}>
          {html ? 'Buka undangan' : <>{PLAY} Putar undangan</>}
        </button>
      </div>
    </div>
  )
}

export function HtmlCover(p: CoverProps) {
  return <CustomCover {...p} html />
}

type ViewProps = {
  t: Theme
  c: Content
  html: boolean
  guest: string | null
  embedded?: boolean
  mode: 'live' | 'preview' | 'demo'
  /** RSVP / wishes / gifts blocks, rendered by InvitationView with the guest's link */
  panels: { id: string; label: string; icon: ReactNode; node: ReactNode }[]
}

export default function CustomView(p: ViewProps) {
  const src = p.c.custom?.src
  const poster = p.c.custom?.poster
  const names = `${p.c.bride.nickname} & ${p.c.groom.nickname}`
  const [opened, setOpened] = useState(false)
  const [sheet, setSheet] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const pos: CSSProperties = p.embedded ? { position: 'absolute' } : { position: 'fixed' }

  useEffect(() => { // the page itself never scrolls: the design fills the screen
    if (p.embedded) return
    const el = document.documentElement
    el.style.overflow = 'hidden'
    return () => { el.style.overflow = '' }
  }, [p.embedded])
  useEffect(() => { setOpened(false) }, [src])

  const open = () => {
    setOpened(true)
    const v = videoRef.current
    if (v) v.play().catch(() => {}) // still inside the tap, so the sound may play
  }

  const missing = (
    <div style={{ ...pos, inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 32, background: p.t.bg, color: p.t.text }}>
      <div style={{ maxWidth: 320, lineHeight: 1.6 }}>
        <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 6 }}>{p.html ? 'Desain HTML belum diunggah' : 'Video undangan belum diunggah'}</div>
        <div style={{ fontSize: 14, opacity: 0.8 }}>{p.mode === 'live' ? 'Undangan ini sedang disiapkan.' : 'Unggah desain Anda di tab Edit → Desain Anda.'}</div>
      </div>
    </div>
  )

  return (
    <div className={'inv inv-' + p.t.slug} style={{ position: 'relative', height: p.embedded ? '100%' : '100dvh', overflow: 'hidden', background: p.html ? '#FFFFFF' : '#000', color: p.t.text, fontFamily: p.t.body }}>
      {!src ? missing : p.html ? (
        <SiteFrame src={src} guest={p.guest} title={`Undangan ${names}`} pos={pos} />
      ) : (
        <Player src={src} poster={poster} videoRef={videoRef} opened={opened} pos={pos} names={names} onPanel={setSheet} panels={p.panels} />
      )}

      {!p.html && src && !opened && (
        <div style={{ ...pos, inset: 0, zIndex: 30 }}>
          <CustomCover c={p.c} guest={p.guest} onOpen={open} />
        </div>
      )}

      {(p.html ? !!src : opened) && p.panels.length > 0 && (
        <nav aria-label="RSVP dan ucapan" style={{ ...pos, right: 12, bottom: p.html ? 14 : 84, zIndex: 25, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {p.panels.map((x) => (
            <button key={x.id} onClick={() => setSheet(x.id)} aria-label={x.label} title={x.label}
              style={{ width: 46, height: 46, borderRadius: 999, border: '1px solid rgba(0,0,0,0.08)', background: 'rgba(255,255,255,0.94)', color: '#1F2A24', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 6px 20px rgba(0,0,0,0.25)' }}>{x.icon}</button>
          ))}
        </nav>
      )}

      {sheet && <Sheet pos={pos} title={p.panels.find((x) => x.id === sheet)?.label || ''} onClose={() => setSheet(null)}>{p.panels.find((x) => x.id === sheet)?.node}</Sheet>}
    </div>
  )
}

function Sheet({ title, onClose, children, pos }: { title: string; onClose: () => void; children: ReactNode; pos: CSSProperties }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div style={{ ...pos, inset: 0, zIndex: 40, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
      <div onClick={onClose} aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.45)' }} />
      <div role="dialog" aria-modal="true" aria-label={title} className="sheet-up" style={{ position: 'relative', maxHeight: '85%', overflowY: 'auto', background: '#FFFFFF', color: '#1F2A24', borderRadius: '20px 20px 0 0', maxWidth: 560, width: '100%', margin: '0 auto', boxShadow: '0 -10px 40px rgba(0,0,0,0.3)' }}>
        <div style={{ position: 'sticky', top: 0, zIndex: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px 8px 20px', background: '#FFFFFF' }}>
          <strong style={{ fontSize: 15 }}>{title}</strong>
          <button onClick={onClose} aria-label="Tutup" style={{ width: 36, height: 36, borderRadius: 999, border: 0, background: '#F1EEE8', cursor: 'pointer', fontSize: 18, lineHeight: 1 }}>×</button>
        </div>
        {children}
      </div>
    </div>
  )
}

function SiteFrame({ src, guest, title, pos }: { src: string; guest: string | null; title: string; pos: CSSProperties }) {
  const ref = useRef<HTMLIFrameElement>(null)
  // The page can greet the guest: their name is in location.hash (#to=…) and in a postMessage on load.
  const url = guest ? `${src}#to=${encodeURIComponent(guest)}` : src
  const onLoad = () => ref.current?.contentWindow?.postMessage({ type: 'ikatan:guest', name: guest || '' }, '*')
  return (
    <iframe ref={ref} src={url} title={title} onLoad={onLoad}
      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads"
      allow="autoplay; fullscreen" referrerPolicy="no-referrer"
      style={{ ...pos, inset: 0, width: '100%', height: '100%', border: 0, background: '#FFFFFF' }} />
  )
}

function Player({ src, poster, videoRef, opened, pos, names, panels, onPanel }: {
  src: string; poster?: string; videoRef: React.RefObject<HTMLVideoElement | null>; opened: boolean; pos: CSSProperties; names: string
  panels: ViewProps['panels']; onPanel: (id: string) => void
}) {
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [time, setTime] = useState(0)
  const [dur, setDur] = useState(0)
  const [ended, setEnded] = useState(false)
  const [chrome, setChrome] = useState(true)
  const hide = useRef<ReturnType<typeof setTimeout> | null>(null)

  const poke = useCallback(() => { // show the controls, hide them again while playing
    setChrome(true)
    if (hide.current) clearTimeout(hide.current)
    hide.current = setTimeout(() => setChrome(false), 2600)
  }, [])
  useEffect(() => () => { if (hide.current) clearTimeout(hide.current) }, [])
  useEffect(() => { // the server-rendered <video> may load its metadata before React hydrates and misses the event
    const v = videoRef.current
    if (v && v.readyState >= 1) setDur(v.duration)
  }, [videoRef])

  const toggle = () => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) { setEnded(false); v.play().catch(() => {}) } else v.pause()
    poke()
  }
  const seek = (s: number) => {
    const v = videoRef.current
    if (v && Number.isFinite(s)) { v.currentTime = s; setTime(s); setEnded(false) }
  }
  const mute = () => {
    const v = videoRef.current
    if (!v) return
    v.muted = !v.muted
    setMuted(v.muted)
    poke()
  }
  const show = chrome || !playing

  return (
    <div style={{ ...pos, inset: 0, background: '#000' }} onMouseMove={opened ? poke : undefined}>
      {/* eslint-disable-next-line jsx-a11y/media-has-caption -- the couple's own video, no caption track exists */}
      <video ref={videoRef} src={src} poster={poster} playsInline preload="metadata"
        onPlay={() => { setPlaying(true); poke() }} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setEnded(true) }}
        onTimeUpdate={(e) => { setTime(e.currentTarget.currentTime); setDur(e.currentTarget.duration) }} onLoadedMetadata={(e) => setDur(e.currentTarget.duration)} onDurationChange={(e) => setDur(e.currentTarget.duration)}
        onClick={toggle}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', cursor: 'pointer' }} />

      {opened && !playing && !ended && (
        <button onClick={toggle} aria-label="Putar video" style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', width: 78, height: 78, borderRadius: 999, border: 0, background: 'rgba(0,0,0,0.5)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', backdropFilter: 'blur(4px)' }}>
          <span style={{ transform: 'scale(1.5)', display: 'flex', marginLeft: 4 }}>{PLAY}</span>
        </button>
      )}

      {ended && (
        <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.62)', color: '#F6F1EA', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, textAlign: 'center', padding: 24 }}>
          <div style={{ fontFamily: 'var(--f-cormorant)', fontStyle: 'italic', fontSize: 38 }}>{names}</div>
          <div style={{ fontSize: 14, opacity: 0.85 }}>Terima kasih telah menyaksikan undangan kami</div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
            {panels.map((x) => (
              <button key={x.id} onClick={() => onPanel(x.id)} style={{ border: 0, borderRadius: 999, padding: '11px 18px', background: '#E9D3A8', color: '#14110F', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}>{x.icon}{x.label}</button>
            ))}
            <button onClick={() => { seek(0); videoRef.current?.play().catch(() => {}) }} style={{ border: '1px solid rgba(246,241,234,0.5)', borderRadius: 999, padding: '11px 18px', background: 'transparent', color: '#F6F1EA', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}>{REPLAY}Putar ulang</button>
          </div>
        </div>
      )}

      {opened && (
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '28px 14px 14px', background: 'linear-gradient(transparent, rgba(0,0,0,0.65))', display: 'flex', alignItems: 'center', gap: 10, color: '#fff', opacity: show ? 1 : 0, transition: 'opacity .35s', pointerEvents: show ? 'auto' : 'none' }}>
          <button onClick={toggle} aria-label={playing ? 'Jeda' : 'Putar'} style={ctl}>{playing ? PAUSE : PLAY}</button>
          <span style={{ fontSize: 12, fontVariantNumeric: 'tabular-nums', minWidth: 34 }}>{mmss(time)}</span>
          <input type="range" min={0} max={dur || 0} step={0.1} value={Math.min(time, dur || 0)} onChange={(e) => { seek(Number(e.target.value)); poke() }}
            aria-label="Posisi video" aria-valuetext={`${mmss(time)} dari ${mmss(dur)}`} className="vid-seek" style={{ flex: 1, accentColor: '#E9D3A8' }} />
          <span style={{ fontSize: 12, fontVariantNumeric: 'tabular-nums', minWidth: 34, textAlign: 'right' }}>{mmss(dur)}</span>
          <button onClick={mute} aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'} style={ctl}>{muted ? MUTED : SOUND}</button>
        </div>
      )}
    </div>
  )
}

const ctl: CSSProperties = { width: 44, height: 44, flex: 'none', borderRadius: 999, border: 0, background: 'rgba(255,255,255,0.16)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }

export const CUSTOM_ICONS = { rsvp: I.check, wishes: I.chat, gifts: I.gift }
