'use client'
/**
 * Photo-centric layout (themes 16–18: abu, ivory, film). Section order follows the mockup:
 * hero photo → save the date (countdown, quote, photo strip) → couple (arch portraits) → event (photo background)
 * → masonry gallery → love story → [RSVP / gift / wishes from InvitationView] → closing photo.
 * Every photo slot falls back to a solid colour; text over photos always sits on a dark overlay.
 */
import { useState, type CSSProperties, type ReactNode } from 'react'
import type { Theme } from './themes'
import type { Content, EventItem } from '@/lib/types'
import { I, Lightbox, Reveal, icsFor, thumbOf, useCountdown } from './shared'
import { dayName, dayNum, directionsUrl, eventStart, longDate, primaryEvent, shortDate, timeRange, venueLine } from '@/lib/format'

type Mode = 'live' | 'preview' | 'demo'
const monthYear = (d?: string) => shortDate(d).replace(/^\d+\s/, '')
const ov = (t: Theme, a: number) => `rgba(${t.overlay || '0,0,0'},${a})`

/** A photo, or a solid colour block when the slot is empty. */
export function PhotoBox({ src, t, alt = '', style, label, thumb = false, priority = false }: { src?: string; t: Theme; alt?: string; style?: CSSProperties; label?: string; thumb?: boolean; priority?: boolean }) {
  if (!src) return <div role={label ? 'img' : undefined} aria-label={label} style={{ background: t.photoFallback, ...style }} />
  return <img src={thumb ? thumbOf(src) : src} alt={alt} loading={priority ? 'eager' : 'lazy'} decoding="async" style={{ display: 'block', objectFit: 'cover', background: t.photoFallback, ...style }} />
}

function initials(c: Content) {
  return [(c.bride.nickname || 'A')[0], (c.groom.nickname || 'B')[0]].map((x) => x.toUpperCase())
}

function Heading({ t, a, b, center = true, light = false }: { t: Theme; a: string; b: string; center?: boolean; light?: boolean }) {
  const film = t.slug === 'film'
  return (
    <h2 style={{ margin: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: center ? 'center' : 'flex-start', gap: '0 10px', fontWeight: 400, lineHeight: 1.1 }}>
      <span style={{ fontFamily: t.head, fontSize: film ? 40 : 34, fontWeight: t.slug === 'abu' ? 500 : 400 }}>{a}</span>
      <span style={{ fontFamily: t.script, fontSize: film ? 40 : t.slug === 'ivory' ? 52 : 42, fontStyle: film ? 'italic' : undefined, color: light ? '#E6E1D6' : film ? t.accent : t.ornament }}>{b}</span>
    </h2>
  )
}

// ---------------------------------------------------------------- top part
export function PhotoTop({ t, c, guest, mode, slug, token }: { t: Theme; c: Content; guest: string | null; mode: Mode; slug?: string; token?: string }) {
  return (
    <>
      <Hero t={t} c={c} guest={guest} />
      <SaveDate t={t} c={c} />
      <Couple t={t} c={c} />
      {c.events.length > 0 && <Events t={t} c={c} mode={mode} slug={slug} token={token} />}
      {c.gallery.length > 0 && <Gallery t={t} c={c} />}
      {c.story.length > 0 && <Story t={t} c={c} />}
    </>
  )
}

function Hero({ t, c, guest }: { t: Theme; c: Content; guest: string | null }) {
  const e = primaryEvent(c)
  return (
    <section id="sampul" style={{ position: 'relative', minHeight: 'min(760px, 92dvh)', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', color: '#FFFFFF', overflow: 'hidden' }}>
      <PhotoBox t={t} src={c.cover_photo} alt={`Foto ${c.bride.nickname} & ${c.groom.nickname}`} priority style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `linear-gradient(to bottom, ${ov(t, 0)} 30%, ${ov(t, 0.55)} 55%, ${ov(t, 0.86)} 100%)` }} />
      <Reveal style={{ position: 'relative', padding: '0 28px 56px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span style={{ fontSize: 11, letterSpacing: '0.32em', textTransform: 'uppercase' }}>The Wedding of</span>
        <h2 style={{ margin: 0, fontFamily: t.names, fontWeight: t.slug === 'abu' ? 500 : 400, fontSize: 54, lineHeight: 1, ...t.namesStyle }}>
          {c.bride.nickname} <span style={{ fontStyle: t.slug === 'film' ? 'italic' : undefined, color: t.slug === 'film' ? t.accent : undefined }}>&amp;</span><br />{c.groom.nickname}
        </h2>
        <span style={{ fontSize: 13, letterSpacing: '0.12em', textTransform: 'uppercase' }}>{longDate(e?.date)}</span>
        {guest && <span style={{ marginTop: 14, fontSize: 13, color: '#E4E1DA' }}>Kepada Yth. <b style={{ color: '#FFFFFF' }}>{guest}</b></span>}
      </Reveal>
    </section>
  )
}

function SaveDate({ t, c }: { t: Theme; c: Content }) {
  const cd = useCountdown(eventStart(primaryEvent(c)))
  const strip = c.gallery.slice(0, 4)
  return (
    <section style={{ background: t.hero, color: t.heroText, padding: '52px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, textAlign: 'center' }}>
      <Reveal style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
        <span style={{ fontSize: 13, letterSpacing: '0.32em' }}>SAVE THE DATE</span>
        {cd && (
          <div role="timer" aria-label="Hitung mundur acara" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10, width: '100%', maxWidth: 420 }}>
            {cd.done ? <span style={{ gridColumn: 'span 4', fontWeight: 600 }}>Hari bahagia telah tiba!</span> :
              ([['d', 'Hari'], ['h', 'Jam'], ['m', 'Menit'], ['s', 'Detik']] as const).map(([k, l]) => (
                <span key={k} style={{ background: 'rgba(255,255,255,0.12)', borderRadius: Math.min(t.radius, 8), padding: '12px 0', fontSize: 11 }}>
                  <b key={cd[k]} className="tick" style={{ display: 'block', fontFamily: t.head, fontSize: 26, fontWeight: 500 }}>{String(cd[k]).padStart(2, '0')}</b>{l}
                </span>
              ))}
          </div>
        )}
      </Reveal>
      {c.quote && (
        <Reveal delay={120} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, maxWidth: 440 }}>
          <svg width="28" height="22" viewBox="0 0 28 22" fill="currentColor" opacity="0.7" aria-hidden="true"><path d="M0 22V12C0 5 4 1 11 0v4C7 5 5 8 5 11h6v11zM17 22V12c0-7 4-11 11-12v4c-4 1-6 4-6 7h6v11z" /></svg>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.8, opacity: 0.92 }}>{c.quote}</p>
        </Reveal>
      )}
      {strip.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${strip.length}, minmax(0, 1fr))`, gap: 6, width: '100%', maxWidth: 440, marginTop: 6 }}>
          {strip.map((src, i) => (
            <Reveal key={src + i} delay={i * 90}><PhotoBox t={t} src={src} thumb style={{ width: '100%', aspectRatio: '3 / 4' }} /></Reveal>
          ))}
        </div>
      )}
    </section>
  )
}

function Couple({ t, c }: { t: Theme; c: Content }) {
  const [a, b] = initials(c)
  const film = t.slug === 'film'
  const arch: CSSProperties = { width: 220, aspectRatio: '3 / 4', borderRadius: film ? 0 : '110px 110px 8px 8px', overflow: 'hidden' }
  const person = (x: Content['bride'], photo: string | undefined, side: 1 | -1) => (
    <Reveal style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <div className="photo-arch" style={{ ...arch, boxShadow: `${side * 12}px 12px 0 ${film ? t.surface : t.border}` }}>
        <PhotoBox t={t} src={photo} alt={x.full_name || x.nickname} label={`Foto ${x.nickname}`} style={{ width: '100%', height: '100%' }} />
      </div>
      <span style={{ fontFamily: t.script, fontSize: film ? 38 : t.slug === 'ivory' ? 50 : 44, lineHeight: 1.1, marginTop: 12, fontStyle: film ? 'italic' : undefined }}>{x.full_name || x.nickname}</span>
      {x.parents && <span style={{ fontSize: 13, lineHeight: 1.7, color: t.muted, maxWidth: 300 }}>{x.parents}</span>}
      {x.instagram && <a href={`https://instagram.com/${x.instagram.replace(/^@/, '')}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 13, color: t.muted, minHeight: 44, display: 'inline-flex', alignItems: 'center' }}>@{x.instagram.replace(/^@/, '')}</a>}
    </Reveal>
  )
  return (
    <section id="mempelai" style={{ padding: '60px 28px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, textAlign: 'center' }}>
      <Reveal>
        <div aria-label={`Monogram ${a} dan ${b}`} role="img" style={{ position: 'relative', width: 96, height: 84, fontFamily: t.head, fontSize: 52, lineHeight: 1, color: t.text }}>
          <span style={{ position: 'absolute', left: 8, top: 0 }}>{a}</span>
          <span style={{ position: 'absolute', left: 47, top: 6, width: 1, height: 72, background: t.text, transform: 'rotate(24deg)' }} />
          <span style={{ position: 'absolute', left: 52, top: 28 }}>{b}</span>
        </div>
      </Reveal>
      {c.opening && <Reveal delay={80}><p style={{ margin: 0, fontSize: 14, lineHeight: 1.8, color: t.muted, maxWidth: 420 }}>{c.opening}</p></Reveal>}
      <span aria-hidden="true" style={{ width: 1, height: 40, background: t.ornament }} />
      {person(c.bride, c.bride_photo, 1)}
      <Reveal><span className="heartbeat" style={{ display: 'inline-block', fontFamily: t.head, fontStyle: 'italic', fontSize: 34, color: film ? t.accent : t.ornament, margin: '8px 0' }}>&amp;</span></Reveal>
      {person(c.groom, c.groom_photo, -1)}
    </section>
  )
}

function Events({ t, c, mode, slug, token }: { t: Theme; c: Content; mode: Mode; slug?: string; token?: string }) {
  const [mapOpen, setMapOpen] = useState<number | null>(null)
  const download = (e: EventItem) => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([icsFor(c, e)], { type: 'text/calendar' }))
    a.download = `undangan-${c.bride.nickname}-${c.groom.nickname}.ics`.toLowerCase()
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const light: CSSProperties = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, padding: '10px 16px', borderRadius: t.btnRadius, fontFamily: 'inherit', fontSize: 13, fontWeight: 600, textDecoration: 'none', cursor: 'pointer' }
  const solid: CSSProperties = { ...light, background: '#F4F2ED', color: '#2D2D2B', border: 0 }
  const ghost: CSSProperties = { ...light, background: 'transparent', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.55)' }
  return (
    <section id="acara" style={{ position: 'relative', overflow: 'hidden', color: '#FFFFFF' }}>
      <PhotoBox t={t} src={c.event_bg_photo || c.cover_photo} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: ov(t, 0.72) }} />
      <div style={{ position: 'relative', padding: '60px 24px', display: 'flex', flexDirection: 'column', gap: 24 }}>
        <Reveal><Heading t={t} a="Wedding" b="Event" center={false} light /></Reveal>
        {c.events.map((e, i) => (
          <Reveal key={i} delay={i * 100}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center', border: '1px solid rgba(255,255,255,0.4)', borderRadius: Math.min(t.radius, 8), padding: '26px 18px', background: 'rgba(0,0,0,0.12)' }}>
              <span style={{ fontFamily: t.head, fontSize: 26 }}>{e.title || 'Acara'}</span>
              <span style={{ fontSize: 13 }}>{dayName(e.date) || 'Tanggal'}</span>
              <span style={{ fontFamily: t.head, fontSize: 54, lineHeight: 1 }}>{dayNum(e.date)}</span>
              <span style={{ fontSize: 13 }}>{monthYear(e.date)}{e.start ? ` · ${timeRange(e)}` : ''}</span>
              {(e.venue || e.address) && <span style={{ fontSize: 13, lineHeight: 1.6, color: '#ECE9E2', marginTop: 6 }}><b style={{ color: '#FFFFFF' }}>{e.venue}</b>{e.venue && e.address ? <br /> : null}{e.address}</span>}
              {mapOpen === i && (e.venue || e.address) && (
                <iframe title={`Peta ${e.venue}`} loading="lazy" referrerPolicy="no-referrer" src={`https://www.google.com/maps?q=${encodeURIComponent(venueLine(e))}&output=embed`}
                  style={{ width: '100%', height: 200, border: 0, borderRadius: Math.min(t.radius, 8), marginTop: 10 }} />
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 12 }}>
                {directionsUrl(e) && <a href={directionsUrl(e)} target="_blank" rel="noopener noreferrer" style={solid}>{I.pin}Google Maps</a>}
                {mode === 'live' && slug
                  ? <a href={`/v1/public/invitations/${slug}/calendar.ics${token ? '?g=' + encodeURIComponent(token) : ''}`} style={ghost}>{I.cal}Kalender</a>
                  : <button onClick={() => download(e)} style={ghost}>{I.cal}Kalender</button>}
                {(e.venue || e.address) && <button onClick={() => setMapOpen(mapOpen === i ? null : i)} aria-expanded={mapOpen === i} style={ghost}>{I.map}{mapOpen === i ? 'Tutup peta' : 'Lihat peta'}</button>}
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

function Gallery({ t, c }: { t: Theme; c: Content }) {
  const [idx, setIdx] = useState<number | null>(null)
  const n = c.gallery.length
  const ratio = (i: number) => (['3 / 4.4', '1 / 1', '1 / 1', '3 / 4.4', '3 / 4', '3 / 4'] as const)[i % 6]
  const cols: [number, string][][] = [[], []]
  c.gallery.forEach((src, i) => cols[i % 2].push([i, src]))
  return (
    <section id="galeri" style={{ padding: '60px 16px', display: 'flex', flexDirection: 'column', gap: 20 }}>
      <Reveal><Heading t={t} a="Our" b="Gallery" /></Reveal>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, alignItems: 'start' }}>
        {cols.map((col, ci) => (
          <div key={ci} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {col.map(([i, src]) => (
              <Reveal key={src + i} delay={(i % 4) * 70}>
                <button onClick={() => setIdx(i)} aria-label={`Buka foto ${i + 1} dari ${n}`} className="zoom-hover" style={{ display: 'block', width: '100%', padding: 0, border: 0, cursor: 'zoom-in', borderRadius: Math.min(t.radius, 6), overflow: 'hidden', aspectRatio: ratio(i), background: t.photoFallback }}>
                  <PhotoBox t={t} src={src} thumb style={{ width: '100%', height: '100%' }} />
                </button>
              </Reveal>
            ))}
          </div>
        ))}
      </div>
      {idx !== null && <Lightbox photos={c.gallery} idx={idx} setIdx={setIdx} />}
    </section>
  )
}

function Story({ t, c }: { t: Theme; c: Content }) {
  const film = t.slug === 'film'
  return (
    <section style={{ background: t.surface, padding: '60px 28px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, textAlign: 'center' }}>
      <Reveal style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <span style={{ fontFamily: t.head, fontSize: 28 }}>{c.bride.nickname} &amp; {c.groom.nickname}</span>
        <span style={{ fontFamily: t.script, fontSize: film ? 36 : 42, fontStyle: film ? 'italic' : undefined, color: film ? t.accent : t.ornament, marginTop: -4 }}>Love Story</span>
      </Reveal>
      <Reveal delay={100}>
        <div style={{ position: 'relative', width: 260, aspectRatio: '4 / 5', borderRadius: film ? 0 : '130px 130px 0 0', background: t.hero, overflow: 'hidden', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
          <div className="float-slow" style={{ width: 200, height: 200, borderRadius: '50%', overflow: 'hidden', marginBottom: 50, border: `3px solid ${t.ornament}` }}>
            <PhotoBox t={t} src={c.couple_photo || c.cover_photo} alt={`${c.bride.nickname} & ${c.groom.nickname}`} label="Foto berdua" style={{ width: '100%', height: '100%' }} />
          </div>
        </div>
      </Reveal>
      <ol style={{ listStyle: 'none', margin: '10px 0 0', padding: '0 0 0 20px', width: '100%', maxWidth: 440, textAlign: 'left', borderLeft: `1px solid ${t.border}`, display: 'flex', flexDirection: 'column', gap: 24 }}>
        {c.story.map((s, i) => (
          <li key={i} style={{ position: 'relative' }}>
            <span aria-hidden="true" style={{ position: 'absolute', left: -25, top: 4, width: 9, height: 9, borderRadius: film ? 0 : '50%', background: film ? t.accent : t.ornament }} />
            <Reveal delay={i * 80} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase', color: t.muted }}>{[s.date, s.title].filter(Boolean).join(' · ')}</span>
              {s.photo && <PhotoBox t={t} src={s.photo} thumb alt={s.title} style={{ width: '100%', aspectRatio: '3 / 2', borderRadius: Math.min(t.radius, 6) }} />}
              {s.text && <span style={{ fontSize: 14, lineHeight: 1.7 }}>{s.text}</span>}
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  )
}

// ---------------------------------------------------------------- closing
export function PhotoClosing({ t, c, mode }: { t: Theme; c: Content; mode: Mode }) {
  return (
    <section id="penutup" style={{ position: 'relative', minHeight: 600, overflow: 'hidden', color: '#FFFFFF', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
      <PhotoBox t={t} src={c.closing_photo || c.cover_photo} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `linear-gradient(to bottom, ${ov(t, 0)} 25%, ${ov(t, 0.6)} 50%, ${ov(t, 0.9)} 100%)` }} />
      <Reveal style={{ position: 'relative', padding: '0 28px 110px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center' }}>
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.8, color: '#EEEBE5', maxWidth: 400 }}>Merupakan kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.</p>
        <span style={{ fontSize: 11, letterSpacing: '0.24em', marginTop: 8 }}>KAMI YANG BERBAHAGIA</span>
        <span style={{ fontFamily: t.script, fontSize: t.slug === 'film' ? 44 : 48, fontStyle: t.slug === 'film' ? 'italic' : undefined, lineHeight: 1.15 }}>{c.bride.nickname} &amp; {c.groom.nickname}</span>
        <a href="/" target={mode === 'live' ? '_blank' : undefined} style={{ fontSize: 12, color: '#DAD6CE' }}>Dibuat dengan ikatan.live</a>
      </Reveal>
    </section>
  )
}

// ---------------------------------------------------------------- dock
const NAV: { id: string; label: string; icon: ReactNode }[] = [
  { id: 'sampul', label: 'Cover', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg> },
  { id: 'mempelai', label: 'Mempelai', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="9" cy="14" r="5" /><circle cx="15" cy="14" r="5" /><path d="M12 3l2 3h-4z" /></svg> },
  { id: 'acara', label: 'Acara', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg> },
  { id: 'galeri', label: 'Galeri', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="M21 15l-5-5L5 21" /></svg> },
  { id: 'ucapan', label: 'Ucapan', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg> },
]

/** Labelled 5-tab bottom nav + spinning music button (photo family). Highlights the section in view. */
export function PhotoDock({ t, c, embedded, active, go, music }: { t: Theme; c: Content; embedded?: boolean; active: string; go: (id: string) => (ev: React.MouseEvent) => void; music: ReactNode }) {
  const avail: Record<string, boolean> = { sampul: true, mempelai: true, acara: c.events.length > 0, galeri: c.gallery.length > 0, ucapan: c.wishes_enabled || c.rsvp_enabled }
  const items = NAV.filter((n) => avail[n.id]).map((n) => (n.id === 'ucapan' && !c.wishes_enabled ? { ...n, id: 'rsvp', label: 'RSVP' } : n))
  return (
    <nav aria-label="Navigasi undangan" className="dock" style={{ position: embedded ? 'sticky' : 'fixed', bottom: 12, left: 0, right: 0, margin: '0 auto', zIndex: 20, width: 'calc(100% - 24px)', maxWidth: 496 }}>
      <div style={{ position: 'absolute', right: 6, bottom: 'calc(100% + 10px)' }}>{music}</div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`, background: t.family === 'editorial' ? t.hero : t.slug === 'ivory' ? 'rgba(59,56,51,0.92)' : 'rgba(30,30,28,0.9)', backdropFilter: 'blur(8px)', borderRadius: t.slug === 'film' ? 0 : 14, padding: '6px 4px', boxShadow: '0 10px 30px rgba(0,0,0,0.25)' }}>
        {items.map((n) => {
          const on = active === n.id
          return (
            <a key={n.id} href={'#' + n.id} onClick={go(n.id)} aria-current={on ? 'true' : undefined}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 48, textDecoration: 'none', fontSize: 10, letterSpacing: '0.02em', color: on ? (t.family === 'editorial' ? t.heroText : '#FFFFFF') : t.family === 'editorial' ? `${t.heroText}B3` : '#BDB9B1', fontWeight: on ? 600 : 400, transition: 'color .2s' }}>
              <span style={{ transform: on ? 'translateY(-1px) scale(1.08)' : 'none', transition: 'transform .2s', color: on && t.slug === 'film' ? t.accent : undefined }}>{n.icon}</span>{n.label}
            </a>
          )
        })}
      </div>
    </nav>
  )
}
