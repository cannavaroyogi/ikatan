'use client'
/**
 * "Warm Editorial" photo layout (themes 19–24, Foto Editorial collection). Built from the business palette guide:
 * 60% light base, 30% theme panel colour, 10% dark/metallic accent. Deliberately distinct from the competitor
 * reference: editorial grid & asymmetric rows, square / rounded-rect / double-rule frames (no oval or arch),
 * monoline ornaments, numbered chapters, and planned colour-panel changes instead of corner watercolours.
 */
import { useState, type CSSProperties, type ReactNode } from 'react'
import type { Theme, ThemeSlug } from './themes'
import type { Content, EventItem } from '@/lib/types'
import { I, Lightbox, Reveal, icsFor, useCountdown } from './shared'
import { PhotoBox } from './photo'
import { dayName, dayNum, directionsUrl, eventStart, longDate, primaryEvent, shortDate, timeRange, venueLine } from '@/lib/format'

type Mode = 'live' | 'preview' | 'demo'

export type Ed = {
  hero: 'split' | 'inset' | 'frame' | 'panel' | 'offset'
  frame: 'square' | 'rounded' | 'tall' | 'double'
  gallery: 'editorial' | 'mosaic' | 'strip'
  ornament: 'linen' | 'botanical' | 'goldrule' | 'flower' | 'none'
  panel: string // 30%: theme colour band
  panelText: string
  deep: string // 10%: dark accent panel
  deepText: string
  deepMuted: string
}

export const EDITORIAL: Partial<Record<ThemeSlug, Ed>> = {
  mocha: { hero: 'split', frame: 'square', gallery: 'editorial', ornament: 'linen', panel: '#E8DDCE', panelText: '#3E2C22', deep: '#604536', deepText: '#FAF7F2', deepMuted: '#E8DDCE' },
  botani: { hero: 'inset', frame: 'rounded', gallery: 'mosaic', ornament: 'botanical', panel: '#DCE3D6', panelText: '#2B3A30', deep: '#35483C', deepText: '#F7F5EE', deepMuted: '#DCE3D6' },
  sampanye: { hero: 'frame', frame: 'double', gallery: 'editorial', ornament: 'goldrule', panel: '#F1E7D6', panelText: '#3F322A', deep: '#665246', deepText: '#FAF7F0', deepMuted: '#E8D8BE' },
  romansa: { hero: 'inset', frame: 'rounded', gallery: 'mosaic', ornament: 'flower', panel: '#F1DEDA', panelText: '#4A333B', deep: '#634650', deepText: '#FBF6F3', deepMuted: '#F1DEDA' },
  biru: { hero: 'offset', frame: 'tall', gallery: 'strip', ornament: 'none', panel: '#D5E1EA', panelText: '#24364A', deep: '#344B60', deepText: '#F8FAFB', deepMuted: '#D5E1EA' },
  burgundi: { hero: 'panel', frame: 'square', gallery: 'editorial', ornament: 'goldrule', panel: '#EFE4DA', panelText: '#3F1D24', deep: '#722F3D', deepText: '#F6F0E8', deepMuted: '#EBD3CF' },
}
export const edOf = (t: Theme): Ed => EDITORIAL[t.slug] || EDITORIAL.mocha!

const linen = (c: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="6" height="6" viewBox="0 0 6 6"><path d="M0 0h6M0 3h6M0 0v6M3 0v6" stroke="${c}" stroke-opacity=".06" stroke-width="1"/></svg>`)}")`

/** Small monoline ornaments (original line-art). */
export function Ornament({ kind, color, width = 120 }: { kind: Ed['ornament']; color: string; width?: number }) {
  if (kind === 'none' || kind === 'linen') return <span aria-hidden="true" style={{ display: 'block', width: 40, height: 1, background: color, opacity: 0.6 }} />
  if (kind === 'goldrule') return <svg aria-hidden="true" width={width} height="12" viewBox="0 0 120 12"><path d="M0 6h52M68 6h52" stroke={color} strokeWidth="1" /><path d="M60 1l5 5l-5 5l-5-5z" fill="none" stroke={color} /><circle cx="60" cy="6" r="1.4" fill={color} /></svg>
  if (kind === 'flower') return <svg aria-hidden="true" width={width} height="18" viewBox="0 0 120 18" fill="none" stroke={color} strokeWidth="1.1"><path d="M0 9h46M74 9h46" /><circle cx="60" cy="9" r="2.4" /><path d="M60 6.6c-2-4 0-6 0-6s2 2 0 6M62.4 9c4-2 6 0 6 0s-2 2-6 0M60 11.4c2 4 0 6 0 6s-2-2 0-6M57.6 9c-4 2-6 0-6 0s2-2 6 0" /></svg>
  return <svg aria-hidden="true" width={width} height="22" viewBox="0 0 120 22" fill="none" stroke={color} strokeWidth="1.1" strokeLinecap="round"><path d="M8 16C36 16 50 10 60 4C70 10 84 16 112 16" /><path d="M30 14c-2-6 2-9 6-10c0 5-2 8-6 10zM46 10c-3-5 0-9 4-10c1 5-1 8-4 10zM90 14c2-6-2-9-6-10c0 5 2 8 6 10zM74 10c3-5 0-9-4-10c-1 5 1 8 4 10z" /></svg>
}

function Heading({ t, ed, no, title, kicker, light, align = 'left' }: { t: Theme; ed: Ed; no: string; title: string; kicker?: string; light?: boolean; align?: 'left' | 'center' }) {
  const col = light ? ed.deepText : t.text
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: align === 'center' ? 'center' : 'flex-start', gap: 8, textAlign: align, marginBottom: 26 }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 11, letterSpacing: '0.28em', textTransform: 'uppercase', color: light ? ed.deepMuted : t.muted }}>
        <b style={{ fontFamily: t.head, fontSize: 13, fontWeight: 500, letterSpacing: '0.08em', color: light ? ed.deepText : t.ornament }}>{no}</b>
        <span aria-hidden="true" style={{ width: 28, height: 1, background: 'currentColor', opacity: 0.6 }} />{kicker}
      </span>
      <h2 style={{ margin: 0, fontFamily: t.head, fontWeight: 400, fontSize: 38, lineHeight: 1.05, color: col }}>{title}</h2>
      {align === 'center' && <Ornament kind={ed.ornament} color={light ? ed.deepMuted : t.ornament} />}
    </div>
  )
}

function frameStyle(t: Theme, ed: Ed, ratio = '4 / 5'): { outer: CSSProperties; inner: CSSProperties } {
  switch (ed.frame) {
    case 'rounded': return { outer: { borderRadius: t.radius, overflow: 'hidden', aspectRatio: ratio }, inner: {} }
    case 'tall': return { outer: { aspectRatio: '3 / 4.3', borderRadius: t.radius, overflow: 'hidden', boxShadow: `14px 14px 0 ${ed.panel}` }, inner: {} }
    case 'double': return { outer: { aspectRatio: ratio, padding: 8, border: `1px solid ${t.ornament}`, outline: `1px solid ${t.ornament}`, outlineOffset: 4, background: t.surface }, inner: {} }
    default: return { outer: { aspectRatio: ratio, overflow: 'hidden' }, inner: {} }
  }
}

function Framed({ t, ed, src, alt, ratio, label, priority }: { t: Theme; ed: Ed; src?: string; alt: string; ratio?: string; label?: string; priority?: boolean }) {
  const f = frameStyle(t, ed, ratio)
  return (
    <div className="photo-arch" style={{ position: 'relative', width: '100%', boxSizing: 'border-box', ...f.outer }}>
      <PhotoBox t={t} src={src} alt={alt} label={label} priority={priority} style={{ width: '100%', height: '100%' }} />
    </div>
  )
}

// ---------------------------------------------------------------- top part
export function EditorialTop({ t, c, guest, mode, slug, token }: { t: Theme; c: Content; guest: string | null; mode: Mode; slug?: string; token?: string }) {
  const ed = edOf(t)
  return (
    <div style={{ backgroundImage: ed.ornament === 'linen' ? linen(t.text) : undefined }}>
      <Hero t={t} ed={ed} c={c} guest={guest} />
      <SaveDate t={t} ed={ed} c={c} />
      <Couple t={t} ed={ed} c={c} />
      {c.quote && <Quote t={t} ed={ed} text={c.quote} />}
      {c.events.length > 0 && <Events t={t} ed={ed} c={c} mode={mode} slug={slug} token={token} />}
      {c.gallery.length > 0 && <Gallery t={t} ed={ed} c={c} />}
      {c.story.length > 0 && <Story t={t} ed={ed} c={c} />}
    </div>
  )
}

function Names({ t, c, size = 50, color }: { t: Theme; c: Content; size?: number; color?: string }) {
  const long = (c.bride.nickname + c.groom.nickname).length > 13
  return (
    <h2 style={{ margin: 0, fontFamily: t.names, fontSize: long ? size * 0.8 : size, lineHeight: 1, fontWeight: 400, color, ...t.namesStyle }}>
      {c.bride.nickname} <span style={{ fontFamily: t.script, fontStyle: 'italic', color: t.ornament }}>&amp;</span> {c.groom.nickname}
    </h2>
  )
}

function Hero({ t, ed, c, guest }: { t: Theme; ed: Ed; c: Content; guest: string | null }) {
  const e = primaryEvent(c)
  const alt = `Foto ${c.bride.nickname} & ${c.groom.nickname}`
  const guestLine = guest && <span style={{ fontSize: 13, color: t.muted }}>Kepada Yth. <b style={{ color: t.text }}>{guest}</b></span>
  if (ed.hero === 'panel') {
    return (
      <section id="sampul" style={{ position: 'relative' }}>
        <PhotoBox t={t} src={c.cover_photo} alt={alt} priority style={{ width: '100%', aspectRatio: '4 / 5' }} />
        <Reveal style={{ position: 'relative', margin: '-90px 20px 0', background: ed.deep, color: ed.deepText, padding: '30px 26px 28px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span style={{ fontSize: 11, letterSpacing: '0.3em', textTransform: 'uppercase', color: ed.deepMuted }}>The Wedding of</span>
          <Names t={t} c={c} size={48} color={ed.deepText} />
          <Ornament kind={ed.ornament} color={t.ornament} />
          <span style={{ fontSize: 13, letterSpacing: '0.14em', textTransform: 'uppercase' }}>{longDate(e?.date)}</span>
          {guest && <span style={{ fontSize: 13, color: ed.deepMuted, marginTop: 6 }}>Kepada Yth. <b style={{ color: ed.deepText }}>{guest}</b></span>}
        </Reveal>
      </section>
    )
  }
  if (ed.hero === 'frame') {
    return (
      <section id="sampul" style={{ padding: '56px 28px 48px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, textAlign: 'center' }}>
        <Reveal style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <span style={{ fontSize: 11, letterSpacing: '0.34em', textTransform: 'uppercase', color: t.muted }}>The Wedding of</span>
          <Ornament kind={ed.ornament} color={t.ornament} />
        </Reveal>
        <Reveal delay={80} style={{ width: 'min(100%, 300px)' }}><Framed t={t} ed={ed} src={c.cover_photo} alt={alt} ratio="1 / 1" priority /></Reveal>
        <Reveal delay={160} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, marginTop: 10 }}>
          <Names t={t} c={c} size={46} />
          <span style={{ fontSize: 12, letterSpacing: '0.26em', textTransform: 'uppercase' }}>{longDate(e?.date)}</span>
          {guestLine}
        </Reveal>
      </section>
    )
  }
  if (ed.hero === 'inset') {
    return (
      <section id="sampul" style={{ background: ed.panel, padding: '22px 18px 40px' }}>
        <Reveal><Framed t={t} ed={ed} src={c.cover_photo} alt={alt} ratio="4 / 5" priority /></Reveal>
        <Reveal delay={120} style={{ position: 'relative', margin: '-64px 14px 0', background: t.bg, borderRadius: t.radius, padding: '26px 22px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center', boxShadow: '0 18px 40px rgba(0,0,0,0.08)' }}>
          <span style={{ fontSize: 11, letterSpacing: '0.3em', textTransform: 'uppercase', color: t.muted }}>The Wedding of</span>
          <Names t={t} c={c} size={t.slug === 'romansa' ? 52 : 46} />
          <Ornament kind={ed.ornament} color={t.ornament} />
          <span style={{ fontSize: 13, letterSpacing: '0.12em', textTransform: 'uppercase' }}>{longDate(e?.date)}</span>
          {guestLine}
        </Reveal>
      </section>
    )
  }
  if (ed.hero === 'offset') {
    return (
      <section id="sampul" style={{ position: 'relative', padding: '40px 0 44px' }}>
        <div aria-hidden="true" style={{ position: 'absolute', top: 0, right: 0, width: '58%', height: '72%', background: ed.panel }} />
        <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: '42px minmax(0,1fr)', gap: 14, paddingRight: 22 }}>
          <span aria-hidden="true" style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', justifySelf: 'center', alignSelf: 'end', fontSize: 11, letterSpacing: '0.34em', textTransform: 'uppercase', color: t.muted }}>{shortDate(e?.date)}</span>
          <Reveal><Framed t={t} ed={ed} src={c.cover_photo} alt={alt} priority /></Reveal>
        </div>
        <Reveal delay={120} style={{ position: 'relative', padding: '34px 24px 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span style={{ fontSize: 11, letterSpacing: '0.3em', textTransform: 'uppercase', color: t.muted }}>The Wedding of</span>
          <Names t={t} c={c} size={52} />
          <span style={{ fontSize: 14 }}>{longDate(e?.date)}</span>
          {guestLine}
        </Reveal>
      </section>
    )
  }
  // split: full-width photo, then an asymmetric text block
  return (
    <section id="sampul">
      <PhotoBox t={t} src={c.cover_photo} alt={alt} priority style={{ width: '100%', aspectRatio: '4 / 5' }} />
      <Reveal style={{ padding: '30px 24px 40px', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', alignItems: 'end', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span style={{ fontSize: 11, letterSpacing: '0.3em', textTransform: 'uppercase', color: t.muted }}>The Wedding of</span>
          <Names t={t} c={c} size={54} />
          {guestLine}
        </div>
        <span style={{ fontFamily: t.head, fontSize: 15, lineHeight: 1.4, textAlign: 'right', borderLeft: `1px solid ${t.ornament}`, paddingLeft: 14 }}>{dayName(e?.date)}<br /><b style={{ fontSize: 34, fontWeight: 400 }}>{dayNum(e?.date)}</b><br />{shortDate(e?.date).replace(/^\d+\s/, '')}</span>
      </Reveal>
    </section>
  )
}

function SaveDate({ t, ed, c }: { t: Theme; ed: Ed; c: Content }) {
  const cd = useCountdown(eventStart(primaryEvent(c)))
  return (
    <section style={{ background: ed.panel, color: ed.panelText, padding: '48px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
      <Reveal style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, width: '100%' }}>
        <span style={{ fontSize: 11, letterSpacing: '0.34em', textTransform: 'uppercase' }}>Save the date</span>
        {cd && (
          <div role="timer" aria-label="Hitung mundur acara" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', width: '100%', maxWidth: 400 }}>
            {cd.done ? <span style={{ gridColumn: 'span 4', fontWeight: 600 }}>Hari bahagia telah tiba!</span> :
              ([['d', 'Hari'], ['h', 'Jam'], ['m', 'Menit'], ['s', 'Detik']] as const).map(([k, l], i) => (
                <span key={k} style={{ padding: '4px 0', borderLeft: i ? `1px solid ${t.ornament}` : undefined, fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                  <b key={cd[k]} className="tick" style={{ display: 'block', fontFamily: t.head, fontSize: 34, fontWeight: 400, letterSpacing: 0 }}>{String(cd[k]).padStart(2, '0')}</b>{l}
                </span>
              ))}
          </div>
        )}
      </Reveal>
      {c.opening && <Reveal delay={100}><p style={{ margin: 0, maxWidth: 420, fontSize: 14, lineHeight: 1.8 }}>{c.opening}</p></Reveal>}
    </section>
  )
}

function Couple({ t, ed, c }: { t: Theme; ed: Ed; c: Content }) {
  const row = (x: Content['bride'], photo: string | undefined, label: string, flip: boolean, i: number) => (
    <Reveal delay={i * 120} style={{ display: 'grid', gridTemplateColumns: flip ? 'minmax(0,1fr) 56%' : '56% minmax(0,1fr)', gap: 18, alignItems: 'end' }}>
      <div style={{ order: flip ? 2 : 1 }}><Framed t={t} ed={ed} src={photo} alt={x.full_name || x.nickname} label={`Foto ${x.nickname}`} /></div>
      <div style={{ order: flip ? 1 : 2, display: 'flex', flexDirection: 'column', gap: 8, textAlign: flip ? 'right' : 'left', paddingBottom: 6 }}>
        <span style={{ fontSize: 10, letterSpacing: '0.26em', textTransform: 'uppercase', color: t.muted }}>{label}</span>
        <span style={{ fontFamily: t.names, fontSize: 28, lineHeight: 1.1, overflowWrap: 'break-word', ...t.namesStyle }}>{x.full_name || x.nickname}</span>
        {x.parents && <span style={{ fontSize: 12.5, lineHeight: 1.6, color: t.muted }}>{x.parents}</span>}
        {x.instagram && <a href={`https://instagram.com/${x.instagram.replace(/^@/, '')}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12.5, color: t.text, minHeight: 44, display: 'inline-flex', alignItems: 'center', justifyContent: flip ? 'flex-end' : 'flex-start' }}>@{x.instagram.replace(/^@/, '')}</a>}
      </div>
    </Reveal>
  )
  return (
    <section id="mempelai" style={{ padding: '60px 22px', display: 'flex', flexDirection: 'column', gap: 34 }}>
      <Heading t={t} ed={ed} no="01" kicker="Mempelai" title="Dua hati, satu janji" />
      {row(c.bride, c.bride_photo, 'Mempelai wanita', false, 0)}
      <Reveal><div aria-hidden="true" style={{ display: 'flex', justifyContent: 'center' }}><span style={{ fontFamily: t.script, fontStyle: 'italic', fontSize: 44, color: t.ornament, lineHeight: 1 }}>&amp;</span></div></Reveal>
      {row(c.groom, c.groom_photo, 'Mempelai pria', true, 1)}
    </section>
  )
}

function Quote({ t, ed, text }: { t: Theme; ed: Ed; text: string }) {
  return (
    <section style={{ background: ed.deep, color: ed.deepText, padding: '56px 28px' }}>
      <Reveal style={{ display: 'grid', gridTemplateColumns: '40px minmax(0,1fr)', gap: 14 }}>
        <span aria-hidden="true" style={{ fontFamily: t.head, fontSize: 80, lineHeight: 0.8, color: t.ornament }}>“</span>
        <blockquote style={{ margin: 0, fontFamily: t.head, fontSize: 21, lineHeight: 1.6, fontStyle: 'italic', borderLeft: `1px solid ${ed.deepMuted}55`, paddingLeft: 18 }}>{text}</blockquote>
      </Reveal>
    </section>
  )
}

function Events({ t, ed, c, mode, slug, token }: { t: Theme; ed: Ed; c: Content; mode: Mode; slug?: string; token?: string }) {
  const [mapOpen, setMapOpen] = useState<number | null>(null)
  const download = (e: EventItem) => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([icsFor(c, e)], { type: 'text/calendar' }))
    a.download = `undangan-${c.bride.nickname}-${c.groom.nickname}.ics`.toLowerCase()
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const b: CSSProperties = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, padding: '10px 16px', borderRadius: t.btnRadius, fontFamily: 'inherit', fontSize: 13, fontWeight: 600, textDecoration: 'none', cursor: 'pointer' }
  const solid: CSSProperties = { ...b, background: t.accent, color: t.onAccent, border: 0 }
  const ghost: CSSProperties = { ...b, background: 'transparent', color: t.text, border: `1px solid ${t.text}55` }
  return (
    <section id="acara" style={{ padding: '60px 22px' }}>
      <Heading t={t} ed={ed} no="02" kicker="Acara" title="Rangkaian acara" />
      <div style={{ borderTop: `1px solid ${t.text}33` }}>
        {c.events.map((e, i) => (
          <Reveal key={i} delay={i * 100} style={{ display: 'grid', gridTemplateColumns: '76px minmax(0,1fr)', gap: 16, padding: '24px 0', borderBottom: `1px solid ${t.text}33` }}>
            <div style={{ textAlign: 'center', background: ed.panel, color: ed.panelText, padding: '12px 0', borderRadius: Math.min(t.radius, 12), alignSelf: 'start' }}>
              <span style={{ display: 'block', fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase' }}>{dayName(e.date)?.slice(0, 3)}</span>
              <b style={{ display: 'block', fontFamily: t.head, fontSize: 36, fontWeight: 400, lineHeight: 1.1 }}>{dayNum(e.date)}</b>
              <span style={{ display: 'block', fontSize: 10, letterSpacing: '0.1em' }}>{shortDate(e.date).replace(/^\d+\s/, '')}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
              <span style={{ fontFamily: t.head, fontSize: 24, lineHeight: 1.15 }}>{e.title || 'Acara'}</span>
              {e.start && <span style={{ fontSize: 13, letterSpacing: '0.06em' }}>{timeRange(e)}</span>}
              {(e.venue || e.address) && <span style={{ fontSize: 13, lineHeight: 1.6, color: t.muted, marginTop: 4 }}><b style={{ color: t.text, fontWeight: 600 }}>{e.venue}</b>{e.venue && e.address ? <br /> : null}{e.address}</span>}
              {mapOpen === i && (e.venue || e.address) && (
                <iframe title={`Peta ${e.venue}`} loading="lazy" referrerPolicy="no-referrer" src={`https://www.google.com/maps?q=${encodeURIComponent(venueLine(e))}&output=embed`}
                  style={{ width: '100%', height: 200, border: 0, borderRadius: Math.min(t.radius, 12), marginTop: 10 }} />
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                {directionsUrl(e) && <a href={directionsUrl(e)} target="_blank" rel="noopener noreferrer" style={solid}>{I.pin}Petunjuk arah</a>}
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

function Gallery({ t, ed, c }: { t: Theme; ed: Ed; c: Content }) {
  const [idx, setIdx] = useState<number | null>(null)
  const n = c.gallery.length
  const r = ed.frame === 'rounded' || ed.frame === 'tall' ? Math.min(t.radius, 16) : 0
  const tile = (src: string, i: number, style: CSSProperties) => (
    <Reveal key={src + i} delay={(i % 4) * 70} style={style}>
      <button onClick={() => setIdx(i)} aria-label={`Buka foto ${i + 1} dari ${n}`} className="zoom-hover" style={{ display: 'block', width: '100%', height: '100%', padding: 0, border: 0, cursor: 'zoom-in', borderRadius: r, overflow: 'hidden', background: t.photoFallback }}>
        <PhotoBox t={t} src={src} thumb style={{ width: '100%', height: '100%' }} />
      </button>
    </Reveal>
  )
  let grid: ReactNode
  if (ed.gallery === 'strip') {
    grid = (
      <div className="snap-x" style={{ display: 'flex', gap: 10, overflowX: 'auto', scrollSnapType: 'x mandatory', margin: '0 -22px', padding: '0 22px 6px' }}>
        {c.gallery.map((src, i) => tile(src, i, { flex: '0 0 62%', aspectRatio: '3 / 4', scrollSnapAlign: 'center' }))}
      </div>
    )
  } else if (ed.gallery === 'mosaic') {
    grid = (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gridAutoRows: 96, gap: 8 }}>
        {c.gallery.map((src, i) => { const [cs, rs] = ([[2, 2], [1, 1], [1, 1], [1, 2], [2, 1], [1, 1]] as const)[i % 6]; return tile(src, i, { gridColumn: `span ${cs}`, gridRow: `span ${rs}` }) })}
      </div>
    )
  } else {
    // editorial: 1 wide, 2 halves, repeat — like a magazine spread
    grid = (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 10 }}>
        {c.gallery.map((src, i) => tile(src, i, i % 3 === 0 || (i === n - 1 && i % 3 === 1) ? { gridColumn: 'span 2', aspectRatio: '16 / 10' } : { aspectRatio: '4 / 5' }))}
      </div>
    )
  }
  return (
    <section id="galeri" style={{ padding: '60px 22px', background: ed.gallery === 'mosaic' ? ed.panel : undefined }}>
      <Heading t={t} ed={ed} no="03" kicker="Galeri" title="Potret kami" />
      {grid}
      {idx !== null && <Lightbox photos={c.gallery} idx={idx} setIdx={setIdx} />}
    </section>
  )
}

function Story({ t, ed, c }: { t: Theme; ed: Ed; c: Content }) {
  return (
    <section style={{ padding: '60px 22px', background: ed.gallery === 'mosaic' ? undefined : ed.panel, color: ed.gallery === 'mosaic' ? undefined : ed.panelText }}>
      <Heading t={t} ed={ed} no="04" kicker="Cerita" title="Perjalanan kami" />
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 28 }}>
        {c.story.map((s, i) => (
          <li key={i}>
            <Reveal delay={i * 80} style={{ display: 'grid', gridTemplateColumns: '64px minmax(0,1fr)', gap: 14 }}>
              <span aria-hidden="true" style={{ fontFamily: t.head, fontSize: 44, lineHeight: 0.9, color: t.ornament }}>{String(i + 1).padStart(2, '0')}</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, borderTop: `1px solid ${t.ornament}`, paddingTop: 10 }}>
                <span style={{ fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', opacity: 0.85 }}>{s.date}</span>
                {s.title && <span style={{ fontFamily: t.head, fontSize: 22 }}>{s.title}</span>}
                {s.photo && <PhotoBox t={t} src={s.photo} thumb alt={s.title} style={{ width: '100%', aspectRatio: '3 / 2', borderRadius: Math.min(t.radius, 12), marginTop: 4 }} />}
                {s.text && <span style={{ fontSize: 14, lineHeight: 1.7 }}>{s.text}</span>}
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  )
}

// ---------------------------------------------------------------- closing
export function EditorialClosing({ t, c, mode }: { t: Theme; c: Content; mode: Mode }) {
  const ed = edOf(t)
  return (
    <section id="penutup" style={{ background: ed.deep, color: ed.deepText, padding: '0 0 110px' }}>
      <PhotoBox t={t} src={c.closing_photo || c.couple_photo || c.cover_photo} alt="" style={{ width: '100%', aspectRatio: '4 / 3' }} />
      <Reveal style={{ padding: '40px 26px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, textAlign: 'center' }}>
        <Ornament kind={ed.ornament} color={t.ornament} />
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.8, color: ed.deepMuted, maxWidth: 400 }}>Merupakan kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.</p>
        <span style={{ fontSize: 11, letterSpacing: '0.28em', textTransform: 'uppercase', marginTop: 6 }}>Kami yang berbahagia</span>
        <Names t={t} c={c} size={44} color={ed.deepText} />
        <a href="/" target={mode === 'live' ? '_blank' : undefined} style={{ fontSize: 12, color: ed.deepMuted, marginTop: 8 }}>Dibuat dengan ikatan.live</a>
      </Reveal>
    </section>
  )
}

