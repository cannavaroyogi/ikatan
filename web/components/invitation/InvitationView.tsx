'use client'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { I, Lightbox, Reveal, icsFor, thumbOf, useCountdown } from './shared'
import { PhotoClosing, PhotoDock, PhotoTop } from './photo'
import { EditorialClosing, EditorialTop } from './editorial'
import { CoupleArt, brideHijab } from './art'
import { IllusDecor } from './covers/illus'
import { COVERS } from './covers'
import { StoryBlock, StoryClosing, StoryTop } from './story/StoryView'
import CustomView, { CUSTOM_ICONS } from './custom'
import { getTheme, isPhotoFamily, type Theme } from './themes'
import { BandBackdrop, Divider, Particles, TitleMotif, bandOf, bandTheme, lookOf, type BandKind, type Look, type SectionKey } from './look'
import { BRIDE, GROOM, Sprite } from './covers/premium'
import { dayName, dayNum, directionsUrl, eventStart, longDate, monthShort, primaryEvent, relTime, timeRange, venueLine } from '@/lib/format'
import type { Content, EventItem, Wish } from '@/lib/types'
import { api, errMsg } from '@/lib/api'

export type ViewMode = 'live' | 'preview' | 'demo'

type Props = {
  template: string
  content: Content
  guestName: string | null
  mode: ViewMode
  slug?: string
  token?: string
  initialWishes?: Wish[]
  initialRsvp?: { attending: boolean; pax: number } | null
  watermark?: boolean
  embedded?: boolean
  startOpen?: boolean
}

// ---------- main ----------
export default function InvitationView(p: Props) {
  const t = getTheme(p.template)
  if (t.family !== 'custom') return <ThemedView {...p} />
  // "Desain Sendiri": the couple's own video / HTML, with our RSVP, wishes & gifts in a sheet (light surface)
  const st = { ...t, bg: '#FFFFFF', surface: '#FAF8F4', text: '#1F2A24', muted: '#4A5650', accent: '#2F4A3A', onAccent: '#FFFFFF', border: '#E6E1D8' }
  const c = p.content
  const css = { '--bg': st.bg, '--text': st.text, '--muted': st.muted, '--accent': st.accent, '--on-accent': st.onAccent, '--surface': st.surface, '--border': st.border, '--head': st.head, '--body': st.body, '--radius': st.radius + 'px', '--btn-radius': st.btnRadius + 'px', '--ornament': st.ornament } as CSSProperties
  const panels = [
    c.rsvp_enabled && { id: 'rsvp', label: 'Konfirmasi kehadiran', icon: CUSTOM_ICONS.rsvp, node: <div style={css}><Rsvp t={st} {...p} /></div> },
    c.wishes_enabled && { id: 'ucapan', label: 'Ucapan & doa', icon: CUSTOM_ICONS.wishes, node: <div style={css}><Wishes t={st} {...p} /></div> },
    c.gifts_enabled && c.gifts.length > 0 && (c.gifts_consent || p.mode !== 'live') && { id: 'hadiah', label: 'Kirim hadiah', icon: CUSTOM_ICONS.gifts, node: <div style={css}><Gifts t={st} c={c} /></div> },
  ].filter((x) => !!x) as { id: string; label: string; icon: ReactNode; node: ReactNode }[]
  return <CustomView t={t} c={c} html={t.slug === 'desain-html'} guest={p.guestName} embedded={p.embedded} mode={p.mode} panels={panels} />
}

function ThemedView(p: Props) {
  const t = getTheme(p.template)
  const c = p.content
  const cover = COVERS[t.slug] || COVERS.sage
  const [opened, setOpened] = useState(!!p.startOpen)
  const [coverGone, setCoverGone] = useState(!!p.startOpen)
  const [playing, setPlaying] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  const open = useCallback(() => {
    setOpened(true)
    setTimeout(() => setCoverGone(true), 900)
    const a = audioRef.current
    if (a && c.music.path) a.play().then(() => setPlaying(true)).catch(() => setPlaying(false)) // autoplay only after interaction
  }, [c.music.path])

  // lock page scroll while cover is shown (live)
  useEffect(() => {
    if (p.embedded) return
    document.documentElement.style.overflow = coverGone ? '' : 'hidden'
    return () => { document.documentElement.style.overflow = '' }
  }, [coverGone, p.embedded])

  useEffect(() => { // re-show cover when the editor switches template
    if (p.embedded && !p.startOpen) { setOpened(false); setCoverGone(false); rootRef.current?.scrollTo({ top: 0 }) }
  }, [p.template, p.embedded, p.startOpen])

  const toggleMusic = () => {
    const a = audioRef.current
    if (!a) return
    if (a.paused) a.play().then(() => setPlaying(true)).catch(() => {})
    else { a.pause(); setPlaying(false) }
  }

  const css = {
    '--bg': t.bg, '--text': t.text, '--muted': t.muted, '--accent': t.accent, '--on-accent': t.onAccent, '--surface': t.surface,
    '--border': t.border, '--head': t.head, '--body': t.body, '--radius': t.radius + 'px', '--btn-radius': t.btnRadius + 'px', '--ornament': t.ornament,
  } as CSSProperties

  const pos: CSSProperties = p.embedded ? { position: 'absolute' } : { position: 'fixed' }
  const photo = isPhotoFamily(t)
  const editorial = t.family === 'editorial'
  const story = t.family === 'story'
  const look = lookOf(t)
  const band = (k: SectionKey, node: (tt: Theme) => ReactNode, particles = false) => {
    const kind = bandOf(look, k)
    const tt = bandTheme(t, look, kind)
    return <Band t={tt} look={look} kind={kind} particles={particles && kind !== 'plain' && kind !== 'alt'}>{node(tt)}</Band>
  }
  const [active, setActive] = useState('sampul')
  useEffect(() => { // photo family: highlight the bottom-nav tab of the section in view
    if (!photo || !coverGone) return
    const root = rootRef.current
    if (!root) return
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; const id = e.target.id; setActive(id === 'penutup' || (id === 'rsvp' && c.wishes_enabled) ? (c.wishes_enabled ? 'ucapan' : c.rsvp_enabled ? 'rsvp' : 'galeri') : id) }),
      { root: p.embedded ? root : null, rootMargin: '-45% 0px -50% 0px' })
    root.querySelectorAll('#sampul, #mempelai, #acara, #galeri, #rsvp, #ucapan, #penutup').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [photo, coverGone, p.embedded, c.wishes_enabled, c.events.length, c.gallery.length])
  const go = (id: string) => (ev: React.MouseEvent) => {
    if (p.embedded) { ev.preventDefault(); rootRef.current?.querySelector('#' + id)?.scrollIntoView({ behavior: 'smooth' }) }
  }
  const musicBtn = c.music.path ? (
    <button onClick={toggleMusic} aria-label={playing ? 'Matikan musik' : 'Putar musik'} className={playing ? 'spin-music' : ''} style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 999, border: 0, background: photo ? t.bg : t.accent, color: photo ? t.text : t.onAccent, cursor: 'pointer', boxShadow: photo ? '0 6px 18px rgba(0,0,0,0.25)' : undefined }}>{playing ? I.note : I.mute}</button>
  ) : null
  const sections = [
    { id: 'mempelai', label: 'Mempelai', icon: I.people, show: true },
    { id: 'acara', label: 'Acara', icon: I.cal, show: c.events.length > 0 },
    { id: 'galeri', label: 'Galeri', icon: I.img, show: c.gallery.length > 0 },
    { id: 'rsvp', label: 'RSVP', icon: I.check, show: c.rsvp_enabled },
    { id: 'ucapan', label: 'Ucapan', icon: I.chat, show: c.wishes_enabled },
  ].filter((s) => s.show)

  return (
    <div ref={rootRef} className={'inv inv-' + t.slug} style={{ ...css, position: 'relative', background: t.bg, color: t.text, fontFamily: t.body, height: p.embedded ? '100%' : undefined, overflowY: p.embedded ? 'auto' : undefined, overflowX: story && !p.embedded ? 'clip' : 'hidden', minHeight: p.embedded ? undefined : '100dvh' }}>
      {c.music.path && <audio ref={audioRef} src={c.music.path} loop preload="none" />}

      {!coverGone && (
        <div className={'cover-wrap' + (opened ? ' leaving' : '')} style={{ ...pos, inset: 0, zIndex: 30, background: t.slug === 'celestial' ? '#0B1026' : t.bg, height: p.embedded ? '100%' : '100dvh' }} aria-hidden={opened}>
          {cover.stage ? <Stage bg={coverBg(t)}><cover.C c={c} guest={p.guestName} onOpen={open} /></Stage> : <cover.C c={c} guest={p.guestName} onOpen={open} />}
        </div>
      )}

      {p.watermark && <Watermark embedded={p.embedded} />}

      <main style={{ maxWidth: 520, margin: '0 auto' }}>
        {story ? <StoryTop slug={t.slug} c={c} guest={p.guestName} mode={p.mode} ready={coverGone} /> : photo ? (editorial ? <EditorialTop t={t} c={c} guest={p.guestName} mode={p.mode} slug={p.slug} token={p.token} /> : <PhotoTop t={t} c={c} guest={p.guestName} mode={p.mode} slug={p.slug} token={p.token} />) : <>
          <Hero t={t} c={c} guest={p.guestName} look={look} />
          {band('couple', (tt) => <Couple t={tt} c={c} look={look} />, true)}
          {c.quote && band('quote', (tt) => <Quote t={tt} text={c.quote} look={look} />, true)}
          {c.events.length > 0 && band('events', (tt) => <Events t={tt} c={c} mode={p.mode} slug={p.slug} token={p.token} look={look} />)}
          {c.story.length > 0 && t.slug !== 'journey' && band('story', (tt) => <Story t={tt} c={c} look={look} />)}
          {c.gallery.length > 0 && band('gallery', (tt) => <Gallery t={tt} c={c} look={look} />)}
        </>}
        {c.rsvp_enabled && (story ? <StoryBlock slug={t.slug} kind="rsvp"><Rsvp t={t} {...p} /></StoryBlock> : photo ? <Rsvp t={t} {...p} /> : band('rsvp', (tt) => <Rsvp t={tt} {...p} />))}
        {c.gifts_enabled && c.gifts.length > 0 && (c.gifts_consent || p.mode !== 'live') && (story ? <StoryBlock slug={t.slug} kind="gifts"><Gifts t={t} c={c} /></StoryBlock> : photo ? <Gifts t={t} c={c} /> : band('gifts', (tt) => <Gifts t={tt} c={c} />))}
        {c.wishes_enabled && (story ? <StoryBlock slug={t.slug} kind="wishes"><Wishes t={t} {...p} /></StoryBlock> : photo ? <Wishes t={t} {...p} /> : band('wishes', (tt) => <Wishes t={tt} {...p} />, true))}
        {story ? <StoryClosing slug={t.slug} c={c} mode={p.mode} /> : photo ? (editorial ? <EditorialClosing t={t} c={c} mode={p.mode} /> : <PhotoClosing t={t} c={c} mode={p.mode} />) : (() => {
          const ft = bandTheme(t, look, 'dark')
          return (
            <>
              <Divider look={look} color={ft.bg} />
              <footer style={{ position: 'relative', overflow: 'hidden', padding: '48px 24px 120px', textAlign: 'center', fontSize: 13, background: ft.bg, color: ft.muted }}>
                <BandBackdrop look={look} kind="dark" t={ft} />
                <Particles look={look} />
                <div style={{ position: 'relative', zIndex: 1 }}>
                  {t.family === 'illus'
                    ? <Reveal style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}><CoupleArt slug={t.slug} hijab={brideHijab(t.slug, c.bride_style)} width={180} className="float-slow" /></Reveal>
                    : c.couple_photo && <Reveal style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}><ThemedPhoto t={ft} src={c.couple_photo} alt={`${c.bride.nickname} & ${c.groom.nickname}`} size={200} /></Reveal>}
                  <Reveal>
                    <div style={{ fontSize: isPx(t) ? 10 : 12, letterSpacing: '0.22em', textTransform: 'uppercase', marginBottom: 10 }}>Sampai jumpa di hari bahagia</div>
                    <div style={{ fontSize: isPx(t) ? 18 : 40, lineHeight: 1.15, marginBottom: 6, ...namesFlavor(ft) }}>{c.bride.nickname} <Amp t={ft} color={ft.accent} /> {c.groom.nickname}</div>
                    <TitleMotif look={look} t={ft} />
                    <p style={{ margin: '14px 0 18px', lineHeight: 1.7 }}>Terima kasih atas doa &amp; kehadiran Anda.</p>
                    <a href="/" target={p.mode === 'live' ? '_blank' : undefined} style={{ color: ft.muted }}>Dibuat dengan ikatan.live</a>
                  </Reveal>
                </div>
              </footer>
            </>
          )
        })()}
      </main>

      {coverGone && photo && <PhotoDock t={t} c={c} embedded={p.embedded} active={active} go={go} music={musicBtn} />}
      {coverGone && !photo && (
        <nav aria-label="Navigasi undangan" className="dock" style={{ position: p.embedded ? 'sticky' : 'fixed', bottom: 12, left: 0, right: 0, margin: '0 auto', zIndex: 20, width: 'fit-content', maxWidth: 'calc(100% - 24px)', display: 'flex', gap: 2, padding: 6, borderRadius: Math.min(t.btnRadius, 999) === 0 ? 0 : 999, background: t.surface, border: `1px solid ${t.border}`, boxShadow: '0 10px 30px rgba(0,0,0,0.18)' }}>
          {sections.map((s) => (
            <a key={s.id} href={'#' + s.id} aria-label={s.label} title={s.label}
              onClick={(ev) => { if (p.embedded) { ev.preventDefault(); rootRef.current?.querySelector('#' + s.id)?.scrollIntoView({ behavior: 'smooth' }) } }}
              style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 999, color: t.text }}>{s.icon}</a>
          ))}
          {c.music.path && (
            <button onClick={toggleMusic} aria-label={playing ? 'Matikan musik' : 'Putar musik'} className={playing ? 'spin-music' : ''} style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 999, border: 0, background: t.accent, color: t.onAccent, cursor: 'pointer' }}>{playing ? I.note : I.mute}</button>
          )}
        </nav>
      )}
    </div>
  )
}

function coverBg(t: Theme) {
  return t.thumb.bg
}

/** Fixed 390×844 artboard scaled to the available box (for absolute/3D covers). */
function Stage({ children, bg }: { children: ReactNode; bg: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [s, setS] = useState(1)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setS(Math.min(el.clientWidth / 390, el.clientHeight / 844)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <div style={{ width: 390, height: 844, flex: 'none', transform: `scale(${s})`, transformOrigin: 'center center' }}>{children}</div>
    </div>
  )
}

function Watermark({ embedded }: { embedded?: boolean }) {
  return (
    <div aria-hidden="true" style={{ position: embedded ? 'sticky' : 'fixed', top: 0, height: 0, zIndex: 40, pointerEvents: 'none' }}>
      <div style={{ position: embedded ? 'absolute' : 'fixed', top: 0, left: 0, right: 0, height: embedded ? 2000 : '100dvh', overflow: 'hidden', pointerEvents: 'none' }}>
        <div style={{ position: 'absolute', inset: '-50%', transform: 'rotate(-28deg)', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 60, alignContent: 'start', opacity: 0.14 }}>
          {Array.from({ length: 60 }, (_, i) => <span key={i} style={{ fontFamily: 'var(--f-jakarta)', fontWeight: 800, fontSize: 22, letterSpacing: '0.2em', color: '#B07A1E' }}>PREMIUM</span>)}
        </div>
      </div>
    </div>
  )
}

const isPx = (t: Theme) => t.slug === 'pixel' || t.slug === 'arcade'
/** "&" between names: pixel fonts draw it oddly, so pixel themes get a pixel heart */
function Amp({ t, color, size = 1 }: { t: Theme; color: string; size?: number }) {
  // Pinyon Script draws '&' like a tick mark: use the heading serif (italic) for it instead
  if (!isPx(t)) return <span style={{ color, ...(t.names.includes('pinyon') ? { fontFamily: t.head, fontStyle: 'italic' } : {}) }}>&amp;</span>
  return <svg aria-label="dan" role="img" width={Math.round(18 * size)} height={Math.round(16 * size)} viewBox="0 0 7 6" shapeRendering="crispEdges" style={{ display: 'inline-block', verticalAlign: 'middle', margin: '0 0.15em' }}><path d="M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z" fill={color} /></svg>
}
/** font size helper: pixel fonts render much larger, so they get their own scale */
const fz = (t: Theme, normal: number, pixel: number, arcade?: number) => (t.slug === 'pixel' ? pixel : t.slug === 'arcade' ? (arcade ?? normal) : normal)

function Band({ t, look, kind, particles, children }: { t: Theme; look: Look; kind: BandKind; particles?: boolean; children: ReactNode }) {
  return (
    <>
      <Divider look={look} color={t.bg} />
      <div className={'band band-' + kind} style={{ position: 'relative', overflow: 'hidden', background: t.bg, color: t.text, padding: '14px 0', borderTop: look.divider === 'line' ? `2px solid ${t.text}` : undefined }}>
        <BandBackdrop look={look} kind={kind} t={t} />
        {particles && <Particles look={look} />}
        <div style={{ position: 'relative', zIndex: 1 }}>{children}</div>
      </div>
    </>
  )
}

function namesFlavor(t: Theme): CSSProperties {
  const ns = { ...t.namesStyle }
  if (t.slug === 'pixel') { ns.color = t.text; ns.textShadow = 'none' }
  if (t.slug === 'arcade') { ns.color = t.text; ns.textShadow = `3px 3px 0 ${t.text === '#FFFFFF' ? '#FF4F9A' : '#FFC93C'}` }
  return { fontFamily: t.names, ...ns }
}

function SectionTitle({ t, children, kicker }: { t: Theme; children: ReactNode; kicker?: string }) {
  const pixel = isPx(t)
  return (
    <div style={{ textAlign: 'center', marginBottom: 22 }}>
      {kicker && <div style={{ fontSize: pixel ? 10 : 12, letterSpacing: '0.2em', textTransform: 'uppercase', color: t.muted, marginBottom: 6 }}>{kicker}</div>}
      <h2 style={{ margin: 0, fontFamily: t.head, fontWeight: t.slug === 'monokrom' ? 800 : 600, fontSize: pixel ? (t.slug === 'pixel' ? 16 : 28) : 34, lineHeight: 1.15, letterSpacing: t.slug === 'monokrom' ? '-0.03em' : undefined, textTransform: t.slug === 'royal' ? 'uppercase' : undefined }}>{pixel && typeof children === 'string' && children.includes('&') ? children.split('&').flatMap((part, k) => (k ? [<Amp key={k} t={t} color={t.accent} />, part] : [part])) : children}</h2>
      <TitleMotif look={lookOf(t)} t={t} />
    </div>
  )
}

function card(t: Theme, extra?: CSSProperties): CSSProperties {
  return { background: t.surface, border: `1px solid ${t.border}`, borderRadius: t.radius, padding: 22, ...t.card, ...extra }
}
function btn(t: Theme, primary = true, extra?: CSSProperties): CSSProperties {
  return {
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, padding: '12px 18px', borderRadius: t.btnRadius,
    fontFamily: t.slug === 'pixel' ? t.body : 'inherit', fontSize: t.slug === 'pixel' ? 11 : t.slug === 'arcade' ? 20 : 15, fontWeight: 600, cursor: 'pointer', textDecoration: 'none',
    ...(primary ? { background: t.accent, color: t.onAccent, border: 0, ...t.btn } : { background: 'transparent', color: t.text, border: `1.5px solid ${t.border}` }),
    ...extra,
  }
}
const fieldStyle = (t: Theme): CSSProperties => ({ width: '100%', boxSizing: 'border-box', padding: '12px 14px', minHeight: 48, borderRadius: Math.min(t.radius, 12), border: `1.5px solid ${t.border}`, background: t.surface, color: t.text, fontFamily: 'inherit', fontSize: t.slug === 'pixel' ? 11 : 16 })

// ---------- sections ----------
function Hero({ t, c, guest, look }: { t: Theme; c: Content; guest: string | null; look: Look }) {
  const e = primaryEvent(c)
  const cd = useCountdown(eventStart(e))
  return (
    <section id="sampul" style={{ padding: '72px 24px 64px', textAlign: 'center', background: t.hero, color: t.heroText, position: 'relative', overflow: 'hidden' }}>
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, backgroundImage: look.pattern(t.heroText), opacity: 0.45 }} />
      <div aria-hidden="true" className="hero-glow" style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at 50% 0%, ${t.ornament}40, transparent 60%)` }} />
      {look.corner && <>
        <div aria-hidden="true" style={{ position: 'absolute', top: 8, left: 8, opacity: 0.9 }}>{look.corner(t.ornament)}</div>
        <div aria-hidden="true" style={{ position: 'absolute', top: 8, right: 8, transform: 'scaleX(-1)', opacity: 0.9 }}>{look.corner(t.ornament)}</div>
      </>}
      <Particles look={look} dense />
      <div style={{ position: 'relative', zIndex: 1 }}>
        <Reveal>
          <div style={{ fontSize: t.slug === 'pixel' ? 10 : 12, letterSpacing: '0.22em', textTransform: 'uppercase', opacity: 0.85 }}>{isPx(t) ? '★ The Wedding of ★' : 'The Wedding of'}</div>
          {t.family === 'illus' ? (
            <div style={{ position: 'relative', height: 300, margin: '14px auto 0', maxWidth: 360 }}>
              <IllusDecor slug={t.slug} />
              <div className="float-slow" style={{ position: 'absolute', left: '50%', bottom: 0, width: 220, marginLeft: -110 }}><CoupleArt slug={t.slug} hijab={brideHijab(t.slug, c.bride_style)} width="100%" label={`Ilustrasi ${c.bride.nickname} dan ${c.groom.nickname}`} /></div>
            </div>
          ) : c.cover_photo && (
            <div className="photo-arch" style={{ width: 180, height: 220, margin: '20px auto 6px', borderRadius: t.radius === 0 ? 0 : '120px 120px 16px 16px', overflow: 'hidden', border: `3px solid ${t.ornament}`, boxShadow: isPx(t) ? '6px 6px 0 rgba(0,0,0,.35)' : '0 18px 40px rgba(0,0,0,.25)' }}>
              <img src={c.cover_photo} alt={`Foto ${c.bride.nickname} & ${c.groom.nickname}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
          )}
          <h2 style={{ margin: '14px 0 8px', fontFamily: t.names, fontSize: t.slug === 'pixel' ? 22 : t.slug === 'arcade' ? 40 : 52, lineHeight: 1.1, ...t.namesStyle, ...(t.slug === 'journey' ? { color: t.heroText } : {}) }}>
            {c.bride.nickname} <Amp t={t} color={t.ornament === t.hero ? t.heroText : t.ornament} size={t.slug === 'pixel' ? 1 : 1.6} /> {c.groom.nickname}
          </h2>
          <div style={{ fontSize: t.slug === 'pixel' ? 11 : 15, opacity: 0.9 }}>{longDate(e?.date)}</div>
        </Reveal>
        {cd && (
          <Reveal delay={150}>
            <div role="timer" aria-label="Hitung mundur acara" style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 22 }}>
              {cd.done ? <span style={{ fontWeight: 700 }}>Hari bahagia telah tiba!</span> :
                ([['d', 'hari'], ['h', 'jam'], ['m', 'menit'], ['s', 'detik']] as const).map(([k, l]) => (
                  <span key={k} style={{ width: 66, padding: '10px 0', borderRadius: Math.min(t.radius, 14), border: `1px solid ${t.heroText}40`, background: `${t.heroText}14`, backdropFilter: 'blur(2px)', fontSize: t.slug === 'pixel' ? 8 : 11 }}>
                    <b key={cd[k]} className="tick" style={{ display: 'block', fontSize: t.slug === 'pixel' ? 16 : 24, fontFamily: isPx(t) ? t.head : undefined }}>{String(cd[k]).padStart(2, '0')}</b>{l}
                  </span>
                ))}
            </div>
          </Reveal>
        )}
        {guest && <Reveal delay={250}><div style={{ marginTop: 22, fontSize: 13, opacity: 0.85 }}>Kepada Yth. <b style={{ opacity: 1 }}>{guest}</b></div></Reveal>}
      </div>
    </section>
  )
}

/** Themes 1–15: a small photo in a frame that matches the theme's illustration style. */
function ThemedPhoto({ t, src, alt, size = 140, shape }: { t: Theme; src: string; alt: string; size?: number; shape?: 'circle' | 'arch' }) {
  const pixel = isPx(t)
  const square = pixel || t.radius === 0
  const sh = shape || (square ? 'square' : ['blush', 'islami', 'bali', 'jawa', 'terracotta'].includes(t.slug) ? 'arch' : 'circle')
  const h = sh === 'arch' ? Math.round(size * 1.25) : size
  const radius = sh === 'circle' ? '50%' : sh === 'arch' ? `${size / 2}px ${size / 2}px ${Math.min(t.radius, 12)}px ${Math.min(t.radius, 12)}px` : 0
  const frame: CSSProperties = pixel
    ? { border: `4px solid ${t.slug === 'arcade' ? '#2B1B4A' : '#1A1C2C'}`, boxShadow: `6px 6px 0 ${t.slug === 'arcade' ? '#FF4F9A' : '#1A1C2C'}` }
    : t.slug === 'journey'
      ? { border: '3px solid #1D3557', boxShadow: '0 6px 0 #1D3557' }
      : t.slug === 'monokrom'
        ? { border: `2px solid ${t.text}` }
        : { border: `3px solid ${t.ornament}`, outline: `1px solid ${t.ornament}`, outlineOffset: 5 }
  return (
    <div className="photo-arch" style={{ width: size, height: h, borderRadius: radius, overflow: 'hidden', flex: 'none', background: t.border, ...frame }}>
      <img src={thumbOf(src)} alt={alt} loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
    </div>
  )
}

function Couple({ t, c, look }: { t: Theme; c: Content; look: Look }) {
  const side = look.couple === 'side'
  const cards = look.couple === 'cards'
  const [lb, lg] = look.labels || ['Mempelai wanita', 'Mempelai pria']
  const person = (x: Content['bride'], label: string, i: 0 | 1, photo?: string) => {
    const inner = (
      <>
        {t.family === 'illus'
          ? <div aria-hidden="true" style={{ marginBottom: 12, width: side ? 112 : 150, height: side ? 150 : 196, borderRadius: t.radius, background: lookOf(t).alt, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', overflow: 'hidden' }}><CoupleArt slug={t.slug} only={i ? 'groom' : 'bride'} hijab={brideHijab(t.slug, c.bride_style)} width="auto" style={{ height: '94%' }} /></div>
          : photo
          ? <div style={{ marginBottom: 14 }}><ThemedPhoto t={t} src={photo} alt={x.full_name || x.nickname} size={side ? 118 : 140} /></div>
          : isPx(t) && <div style={{ marginBottom: 10 }}><Sprite rows={i ? GROOM : BRIDE} w={50} h={70} className={'px-bob' + (i ? ' d2' : '')} /></div>}
        <span style={{ fontSize: fz(t, 11, 9, 16), letterSpacing: '0.18em', textTransform: 'uppercase', color: isPx(t) ? t.accent === '#FFE066' ? t.text : t.accent : t.muted, fontWeight: 600, marginBottom: 4 }}>{label}</span>
        <span style={{ fontSize: side ? fz(t, 28, 11, 19) : fz(t, 36, 16, 30), lineHeight: 1.2, overflowWrap: 'break-word', hyphens: 'auto', ...namesFlavor(t) }}>{x.full_name || x.nickname}</span>
        {x.parents && <span style={{ fontSize: fz(t, 14, 9), color: t.muted, lineHeight: 1.6, marginTop: 4 }}>{x.parents}</span>}
        {x.instagram && <a href={`https://instagram.com/${x.instagram.replace(/^@/, '')}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 13, color: t.muted, minHeight: 44, display: 'inline-flex', alignItems: 'center' }}>@{x.instagram.replace(/^@/, '')}</a>}
      </>
    )
    const col: CSSProperties = { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, minWidth: 0 }
    return (
      <Reveal delay={i ? 200 : 80}>
        {cards
          ? <div className="lift-soft" style={{ ...card(t), ...col, position: 'relative', padding: '28px 20px 22px', transform: `rotate(${i ? 1.4 : -1.4}deg)`, maxWidth: 360, margin: '0 auto' }}>
              {t.slug === 'rustic' && <span aria-hidden="true" style={{ position: 'absolute', top: 10, left: '50%', width: 12, height: 12, marginLeft: -6, borderRadius: '50%', background: t.bg, boxShadow: 'inset 0 1px 2px rgba(0,0,0,.35)' }} />}
              {inner}
            </div>
          : <div style={col}>{inner}</div>}
      </Reveal>
    )
  }
  const amp = <Reveal delay={140}><span className="heartbeat" style={{ display: 'inline-block', fontFamily: t.head, fontSize: side ? 40 : 32, color: t.ornament, lineHeight: 1 }}><Amp t={t} color={isPx(t) ? '#FF4F9A' : t.ornament} size={1.4} /></span></Reveal>
  return (
    <section id="mempelai" style={{ padding: '44px 20px', textAlign: 'center' }}>
      {c.opening && <Reveal><p style={{ margin: '0 auto 26px', fontSize: fz(t, 15, 10), lineHeight: 1.8, color: t.muted, maxWidth: 420 }}>{c.opening}</p></Reveal>}
      {side ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto minmax(0,1fr)', alignItems: 'center', gap: 8 }}>
          {person(c.bride, lb, 0, c.bride_photo)}{amp}{person(c.groom, lg, 1, c.groom_photo)}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: cards ? 22 : 18 }}>
          {person(c.bride, lb, 0, c.bride_photo)}{amp}{person(c.groom, lg, 1, c.groom_photo)}
        </div>
      )}
    </section>
  )
}

function Quote({ t, text, look }: { t: Theme; text: string; look: Look }) {
  if (look.quote === 'dialog') {
    return (
      <section style={{ padding: '40px 20px' }}>
        <Reveal>
          <div style={{ ...card(t), position: 'relative', fontFamily: t.body, fontSize: fz(t, 16, 10, 22), lineHeight: 1.8, textAlign: 'left', padding: '22px 22px 30px' }}>
            <span style={{ position: 'absolute', top: -14, left: 14, background: t.accent, color: t.onAccent, padding: '4px 10px', fontSize: fz(t, 12, 9, 16), fontFamily: t.head, border: `3px solid ${t.border}` }}>♥ PESAN</span>
            {text}
            <span className="blink" aria-hidden="true" style={{ position: 'absolute', right: 14, bottom: 8, fontSize: 12 }}>▼</span>
          </div>
        </Reveal>
      </section>
    )
  }
  if (look.quote === 'note') {
    return (
      <section style={{ padding: '44px 28px' }}>
        <Reveal>
          <div style={{ position: 'relative', background: '#FFFDF6', color: '#3E2A1C', padding: '30px 24px 24px', transform: 'rotate(-1.2deg)', boxShadow: '0 14px 30px rgba(62,42,28,.2)', backgroundImage: 'repeating-linear-gradient(transparent 0 31px, rgba(90,58,34,.12) 31px 32px)', fontFamily: t.head, fontSize: 24, lineHeight: '32px', textAlign: 'center' }}>
            <span aria-hidden="true" style={{ position: 'absolute', top: -12, left: '50%', width: 96, height: 24, marginLeft: -48, background: 'rgba(230,214,180,.85)', transform: 'rotate(2deg)', boxShadow: '0 1px 2px rgba(0,0,0,.1)' }} />
            {text}
          </div>
        </Reveal>
      </section>
    )
  }
  return (
    <section style={{ padding: '56px 28px', textAlign: 'center' }}>
      <Reveal>
        <span aria-hidden="true" style={{ display: 'block', fontFamily: t.head, fontSize: 84, lineHeight: 0.6, color: t.ornament, opacity: 0.9, marginBottom: 8 }}>“</span>
        <blockquote style={{ margin: 0, fontFamily: t.head, fontStyle: t.slug === 'monokrom' ? 'normal' : 'italic', fontWeight: t.slug === 'monokrom' ? 700 : 400, fontSize: t.slug === 'monokrom' ? 24 : 23, lineHeight: 1.55, letterSpacing: t.slug === 'monokrom' ? '-0.01em' : undefined }}>{text}</blockquote>
        <TitleMotif look={look} t={t} />
      </Reveal>
    </section>
  )
}

function EventActions({ t, c, e, i, mode, slug, token, mapOpen, setMapOpen }: { t: Theme; c: Content; e: EventItem; i: number; mode: ViewMode; slug?: string; token?: string; mapOpen: number | null; setMapOpen: (v: number | null) => void }) {
  const download = () => {
    const blob = new Blob([icsFor(c, e)], { type: 'text/calendar' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `undangan-${c.bride.nickname}-${c.groom.nickname}.ics`.toLowerCase()
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const dir = directionsUrl(e)
  return (
    <>
      {mapOpen === i && (e.venue || e.address) && (
        <iframe title={`Peta ${e.venue}`} loading="lazy" referrerPolicy="no-referrer" src={`https://www.google.com/maps?q=${encodeURIComponent(venueLine(e))}&output=embed`}
          style={{ width: '100%', height: 200, border: 0, borderRadius: Math.min(t.radius, 12), marginTop: 10 }} />
      )}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
        {dir
          ? <a href={dir} target="_blank" rel="noopener noreferrer" style={btn(t, true)}>{I.pin}Petunjuk arah</a>
          : <span style={{ ...btn(t, true), opacity: 0.5, cursor: 'default' }}>{I.pin}Arah menyusul</span>}
        {mode === 'live' && slug
          ? <a href={`/v1/public/invitations/${slug}/calendar.ics${token ? '?g=' + encodeURIComponent(token) : ''}`} style={btn(t, false)}>{I.cal}Kalender</a>
          : <button onClick={download} style={btn(t, false)}>{I.cal}Kalender</button>}
        {(e.venue || e.address) && <button onClick={() => setMapOpen(mapOpen === i ? null : i)} aria-expanded={mapOpen === i} style={{ ...btn(t, false), gridColumn: 'span 2' }}>{I.map}{mapOpen === i ? 'Tutup peta' : 'Lihat peta'}</button>}
      </div>
    </>
  )
}

function Events({ t, c, mode, slug, token, look }: { t: Theme; c: Content; mode: ViewMode; slug?: string; token?: string; look: Look }) {
  const [mapOpen, setMapOpen] = useState<number | null>(null)
  const actions = (e: EventItem, i: number) => <EventActions t={t} c={c} e={e} i={i} mode={mode} slug={slug} token={token} mapOpen={mapOpen} setMapOpen={setMapOpen} />
  const kick = (e: EventItem, i: number) => isPx(t) ? `${t.slug === 'arcade' ? 'LEVEL' : 'QUEST'} ${i + 1} · ${(e.title || 'Acara').toUpperCase()}` : e.title || 'Acara'
  const venue = (e: EventItem) => (e.venue || e.address) && <span style={{ fontSize: fz(t, 15, 10, 19), color: t.muted, marginTop: 4, lineHeight: 1.5 }}><b style={{ color: t.text }}>{e.venue}</b>{e.venue && e.address ? <br /> : null}{e.address}</span>
  const small: CSSProperties = { fontSize: fz(t, 12, 9, 16), letterSpacing: '0.12em', textTransform: 'uppercase', color: t.muted, fontWeight: 600 }
  let body: ReactNode
  if (look.events === 'ticket') {
    body = c.events.map((e, i) => (
      <Reveal key={i} delay={i * 100}>
        <div className="lift-soft" style={{ ...card(t), padding: 0, display: 'grid', gridTemplateColumns: '88px minmax(0,1fr)', overflow: 'hidden', position: 'relative' }}>
          <div style={{ background: t.accent, color: t.onAccent, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '18px 6px', textAlign: 'center', borderRight: `2px dashed ${t.surface}` }}>
            <span style={{ fontSize: fz(t, 11, 8, 15), letterSpacing: '0.12em', textTransform: 'uppercase' }}>{dayName(e.date) || 'Hari'}</span>
            <b style={{ fontFamily: t.head, fontSize: fz(t, 40, 20, 40), lineHeight: 1.1 }}>{dayNum(e.date) || '–'}</b>
            <span style={{ fontSize: fz(t, 12, 8, 16), textTransform: 'uppercase' }}>{monthShort(e.date)}</span>
          </div>
          <div style={{ padding: '18px 16px', display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
            <span style={small}>{kick(e, i)}</span>
            {e.start && <span style={{ fontSize: fz(t, 18, 11, 22), fontWeight: 700 }}>{timeRange(e)}</span>}
            {venue(e)}
          </div>
          <div style={{ gridColumn: '1 / -1', padding: '0 16px 16px', borderTop: `1px dashed ${t.border}` }}>{actions(e, i)}</div>
          {!isPx(t) && <>
            <span aria-hidden="true" style={{ position: 'absolute', left: 78, top: -10, width: 20, height: 20, borderRadius: '50%', background: t.bg }} />
            <span aria-hidden="true" style={{ position: 'absolute', left: 78, bottom: -10, width: 20, height: 20, borderRadius: '50%', background: t.bg }} />
          </>}
        </div>
      </Reveal>
    ))
  } else if (look.events === 'timeline') {
    body = (
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, position: 'relative' }}>
        <span aria-hidden="true" style={{ position: 'absolute', left: 11, top: 8, bottom: 8, width: 2, background: `linear-gradient(${t.accent}, ${t.border})` }} />
        {c.events.map((e, i) => (
          <li key={i} style={{ position: 'relative', paddingLeft: 40, paddingBottom: i === c.events.length - 1 ? 0 : 28 }}>
            <Reveal delay={i * 100}>
              <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: 2, width: 24, height: 24, borderRadius: t.radius === 0 ? 0 : '50%', background: t.accent, boxShadow: `0 0 0 6px ${t.accent}2E` }} />
              <span style={small}>{kick(e, i)}</span>
              <div style={{ fontFamily: t.head, fontSize: fz(t, 30, 14, 30), fontWeight: t.slug === 'monokrom' ? 800 : 600, lineHeight: 1.15, margin: '4px 0' }}>{e.start || longDate(e.date)}{e.start && <span style={{ fontSize: '0.5em', color: t.muted, fontWeight: 400 }}> {e.end ? `– ${e.end}` : ''} {e.timezone}</span>}</div>
              <div style={{ fontSize: fz(t, 15, 10, 19), fontWeight: 600 }}>{longDate(e.date)}</div>
              {venue(e)}
              {actions(e, i)}
            </Reveal>
          </li>
        ))}
      </ol>
    )
  } else if (look.events === 'calendar') {
    body = c.events.map((e, i) => (
      <Reveal key={i} delay={i * 100}>
        <div className="lift-soft" style={{ ...card(t), padding: 0, overflow: 'hidden' }}>
          <div style={{ position: 'relative', background: t.accent, color: t.onAccent, padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: fz(t, 13, 9, 17), letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: 700 }}>
            <span>{e.title || 'Acara'}</span><span>{monthShort(e.date)}</span>
            {[28, 'calc(100% - 40px)'].map((l, k) => <span key={k} aria-hidden="true" style={{ position: 'absolute', top: -6, left: l, width: 12, height: 18, borderRadius: 6, background: t.surface, border: `2px solid ${t.border}` }} />)}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr)', gap: 18, alignItems: 'center', padding: '18px 18px 0' }}>
            <div style={{ textAlign: 'center', minWidth: 74 }}>
              <div style={{ fontFamily: t.head, fontSize: 60, lineHeight: 1, color: t.accent === t.surface ? t.text : t.accent }}>{dayNum(e.date) || '–'}</div>
              <div style={{ fontSize: 13, color: t.muted, textTransform: 'uppercase', letterSpacing: '0.12em' }}>{dayName(e.date)}</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, borderLeft: `1px solid ${t.border}`, paddingLeft: 16 }}>
              {e.start && <span style={{ fontSize: 18, fontWeight: 700 }}>{timeRange(e)}</span>}
              {venue(e)}
            </div>
          </div>
          <div style={{ padding: '4px 18px 18px' }}>{actions(e, i)}</div>
        </div>
      </Reveal>
    ))
  } else {
    body = c.events.map((e, i) => (
      <Reveal key={i} delay={i * 100}>
        <div className="lift-soft" style={{ ...card(t), display: 'flex', flexDirection: 'column', gap: 6, position: 'relative', ...(t.slug === 'islami' ? { borderRadius: `${Math.min(t.radius * 6, 120)}px ${Math.min(t.radius * 6, 120)}px ${t.radius}px ${t.radius}px`, paddingTop: 40, textAlign: 'center' } : {}) }}>
          <span style={small}>{kick(e, i)}</span>
          <span style={{ fontSize: fz(t, 20, 11, 24), fontWeight: 700, fontFamily: t.slug === 'dimensi' ? t.head : undefined }}>{longDate(e.date)}</span>
          {e.start && <span style={{ fontSize: fz(t, 15, 10, 19), color: t.muted }}>{timeRange(e)}</span>}
          {venue(e)}
          {actions(e, i)}
        </div>
      </Reveal>
    ))
  }
  return (
    <section id="acara" style={{ padding: '40px 20px' }}>
      <SectionTitle t={t} kicker="Save the date">Rangkaian acara</SectionTitle>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>{body}</div>
    </section>
  )
}

function Story({ t, c, look }: { t: Theme; c: Content; look: Look }) {
  const zig = look.story === 'zigzag'
  return (
    <section style={{ padding: '40px 22px' }}>
      <SectionTitle t={t} kicker="Our story">Cerita kami</SectionTitle>
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, position: 'relative' }}>
        <span aria-hidden="true" style={{ position: 'absolute', left: zig ? '50%' : 9, top: 6, bottom: 6, width: 2, marginLeft: zig ? -1 : 0, background: t.border }} />
        {c.story.map((s, i) => {
          const right = zig && i % 2 === 1
          return (
            <li key={i} style={{ position: 'relative', paddingLeft: zig ? (right ? 'calc(50% + 18px)' : 0) : 34, paddingRight: zig ? (right ? 0 : 'calc(50% + 18px)') : 0, paddingBottom: 26, textAlign: zig ? (right ? 'left' : 'right') : 'left' }}>
              <Reveal delay={i * 80}>
                <span aria-hidden="true" style={{ position: 'absolute', left: zig ? 'calc(50% - 8px)' : 2, top: 4, width: 16, height: 16, borderRadius: t.radius === 0 ? 0 : '50%', background: t.accent, boxShadow: `0 0 0 4px ${t.bg}` }} />
                <div style={{ fontSize: fz(t, 12, 9, 16), letterSpacing: '0.1em', textTransform: 'uppercase', color: t.muted, fontWeight: 600 }}>{s.date}</div>
                <div style={{ fontFamily: t.head, fontSize: fz(t, 22, 12, 24), fontWeight: 600, margin: '2px 0 4px' }}>{s.title}</div>
                {s.photo && <img src={thumbOf(s.photo)} alt={s.title} loading="lazy" decoding="async" style={{ display: 'block', width: '100%', aspectRatio: zig ? '1 / 1' : '3 / 2', objectFit: 'cover', margin: '6px 0 8px', borderRadius: Math.min(t.radius, 12), border: isPx(t) ? `3px solid ${t.border}` : `1px solid ${t.border}` }} />}
                <p style={{ margin: 0, fontSize: fz(t, 15, 10, 19), lineHeight: 1.6, color: t.muted }}>{s.text}</p>
              </Reveal>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function Gallery({ t, c, look }: { t: Theme; c: Content; look: Look }) {
  const [idx, setIdx] = useState<number | null>(null)
  const n = c.gallery.length
  const open = (i: number, extra: CSSProperties, inner?: ReactNode) => (
    <button onClick={() => setIdx(i)} aria-label={`Buka foto ${i + 1} dari ${n}`} className="zoom-hover" style={{ display: 'block', width: '100%', padding: 0, border: 0, cursor: 'zoom-in', overflow: 'hidden', background: t.border, ...extra }}>
      {inner || <img src={thumbOf(c.gallery[i])} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
    </button>
  )
  const r = Math.min(t.radius, 16)
  let body: ReactNode
  if (look.gallery === 'masonry') {
    body = (
      <div style={{ columnCount: 2, columnGap: 10 }}>
        {c.gallery.map((src, i) => (
          <div key={src + i} style={{ breakInside: 'avoid', marginBottom: 10 }}>
            <Reveal delay={(i % 4) * 70}>{open(i, { borderRadius: r, aspectRatio: ['3 / 4', '1 / 1', '4 / 5', '4 / 3'][i % 4] })}</Reveal>
          </div>
        ))}
      </div>
    )
  } else if (look.gallery === 'polaroid') {
    body = (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '22px 14px', padding: '6px 4px' }}>
        {c.gallery.map((src, i) => (
          <Reveal key={src + i} delay={(i % 4) * 70}>
            <div style={{ position: 'relative', background: '#FFFFFF', padding: '8px 8px 26px', boxShadow: '0 10px 24px rgba(0,0,0,.16)', transform: `rotate(${[-3, 2.5, -1.5, 3][i % 4]}deg)` }}>
              <span aria-hidden="true" style={{ position: 'absolute', top: -9, left: '50%', width: 54, height: 18, marginLeft: -27, background: `${t.ornament}AA`, transform: `rotate(${i % 2 ? 4 : -4}deg)`, zIndex: 1 }} />
              {open(i, { aspectRatio: '1 / 1' })}
            </div>
          </Reveal>
        ))}
      </div>
    )
  } else if (look.gallery === 'carousel') {
    body = (
      <>
        <div className="snap-x" style={{ display: 'flex', gap: 12, overflowX: 'auto', scrollSnapType: 'x mandatory', padding: '4px 20px 14px', margin: '0 -20px', scrollbarWidth: 'none' }}>
          {c.gallery.map((src, i) => (
            <div key={src + i} style={{ flex: '0 0 74%', scrollSnapAlign: 'center' }}>
              {open(i, { borderRadius: Math.max(r, 12), aspectRatio: '4 / 5', boxShadow: '0 14px 30px rgba(0,0,0,.22)' })}
            </div>
          ))}
        </div>
        <p style={{ margin: '4px 0 0', textAlign: 'center', fontSize: 13, color: t.muted }}>Geser untuk melihat {n} foto →</p>
      </>
    )
  } else {
    body = (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
        {c.gallery.map((src, i) => (
          <Reveal key={src + i} delay={(i % 4) * 70} style={{ gridColumn: i % 5 === 0 ? 'span 2' : undefined }}>
            {open(i, { borderRadius: r, aspectRatio: i % 5 === 0 ? '16 / 10' : '1 / 1', ...(isPx(t) ? { border: `4px solid ${t.border}` } : t.slug === 'royal' ? { outline: `1px solid ${t.ornament}`, outlineOffset: -6 } : {}) })}
          </Reveal>
        ))}
      </div>
    )
  }
  return (
    <section id="galeri" style={{ padding: '40px 20px' }}>
      <SectionTitle t={t} kicker="Momen">Galeri</SectionTitle>
      {body}
      {idx !== null && <Lightbox photos={c.gallery} idx={idx} setIdx={setIdx} />}
    </section>
  )
}

function Rsvp({ t, mode, slug, token, guestName, initialRsvp }: { t: Theme } & Props) {
  const [att, setAtt] = useState<boolean>(initialRsvp?.attending ?? true)
  const [pax, setPax] = useState(initialRsvp?.pax || 1)
  const [name, setName] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>(initialRsvp ? 'sent' : 'idle')
  const [err, setErr] = useState('')
  const send = async () => {
    setErr('')
    if (!guestName && !name.trim()) { setErr('Isi nama Anda dulu ya'); return }
    if (mode !== 'live') { setState('sent'); return }
    setState('sending')
    try {
      await api(`/v1/public/${slug}/rsvp${token ? '?g=' + encodeURIComponent(token) : ''}`, { method: 'POST', body: { attending: att, pax: att ? pax : 0, name: guestName ? '' : name } })
      setState('sent')
    } catch (e) { setErr(errMsg(e)); setState('idle') }
  }
  const opt = (on: boolean): CSSProperties => ({ ...btn(t, false), justifyContent: 'flex-start', textAlign: 'left', border: `2px solid ${on ? t.accent === t.surface ? t.text : t.accent : t.border}`, background: on ? `${t.accent}18` : 'transparent' })
  const stepBtn: CSSProperties = { width: 44, height: 44, borderRadius: t.radius === 0 ? 0 : 999, border: `1.5px solid ${t.border}`, background: t.surface, color: t.text, fontSize: 20, cursor: 'pointer' }
  return (
    <section id="rsvp" style={{ padding: '40px 20px' }}>
      <Reveal>
        <div style={card(t)}>
          <SectionTitle t={t} kicker="RSVP">Konfirmasi kehadiran</SectionTitle>
          {state === 'sent' ? (
            <div role="status" className="pop" style={{ textAlign: 'center', padding: 16, borderRadius: Math.min(t.radius, 14), background: `${t.accent}18`, fontWeight: 600, lineHeight: 1.6 }}>
              <div aria-hidden="true" style={{ display: 'flex', justifyContent: 'center', marginBottom: 6 }}><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="10" /><path className="draw" d="M7 12.5l3.2 3.2L17 9" /></svg></div>
              Terima kasih! Konfirmasi Anda sudah kami terima{mode !== 'live' ? ' (pratinjau)' : ''}.
              <div><button onClick={() => setState('idle')} style={{ marginTop: 8, background: 'none', border: 0, color: t.muted, textDecoration: 'underline', cursor: 'pointer', minHeight: 44, fontFamily: 'inherit' }}>Ubah jawaban</button></div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {!guestName && <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600, color: t.muted }}>Nama<input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} style={fieldStyle(t)} autoComplete="name" /></label>}
              <div role="radiogroup" aria-label="Kehadiran" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button role="radio" aria-checked={att} onClick={() => setAtt(true)} style={opt(att)}>Ya, saya akan hadir</button>
                <button role="radio" aria-checked={!att} onClick={() => setAtt(false)} style={opt(!att)}>Maaf, tidak bisa hadir</button>
              </div>
              {att && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, fontSize: 14, fontWeight: 600, color: t.muted }}>
                  <span id="pax-label">Jumlah tamu</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 12 }} aria-labelledby="pax-label">
                    <button aria-label="Kurangi" onClick={() => setPax(Math.max(1, pax - 1))} style={stepBtn}>−</button>
                    <b aria-live="polite" style={{ fontSize: 18, color: t.text, minWidth: 20, textAlign: 'center' }}>{pax}</b>
                    <button aria-label="Tambah" onClick={() => setPax(Math.min(5, pax + 1))} style={stepBtn}>+</button>
                  </span>
                </div>
              )}
              {err && <p role="alert" style={{ margin: 0, color: '#B42318', fontSize: 14 }}>{err}</p>}
              <button onClick={send} disabled={state === 'sending'} className="press" style={btn(t, true, { marginTop: 6 })}>{state === 'sending' ? 'Mengirim…' : 'Kirim konfirmasi'}</button>
            </div>
          )}
        </div>
      </Reveal>
    </section>
  )
}

function Gifts({ t, c }: { t: Theme; c: Content }) {
  const [copied, setCopied] = useState<number | null>(null)
  const copy = async (i: number, v: string) => {
    try { await navigator.clipboard.writeText(v.replace(/\s/g, '')) } catch { /* ignore */ }
    setCopied(i)
    setTimeout(() => setCopied(null), 1800)
  }
  return (
    <section style={{ padding: '40px 20px' }}>
      <Reveal>
        <div style={{ ...card(t), textAlign: 'center' }}>
          <div aria-hidden="true" className="float-slow" style={{ color: t.ornament, display: 'inline-block' }}>{I.gift}</div>
          <SectionTitle t={t}>Amplop digital</SectionTitle>
          <p style={{ margin: '0 0 14px', fontSize: t.slug === 'pixel' ? 10 : 14, color: t.muted, lineHeight: 1.6 }}>Doa restu Anda sudah lebih dari cukup. Bila ingin memberi tanda kasih:</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {c.gifts.map((g, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '14px 16px', borderRadius: Math.min(t.radius, 14), background: t.bg, border: `1px solid ${t.border}`, textAlign: 'left' }}>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                  <b style={{ fontSize: t.slug === 'pixel' ? 10 : 14 }}>{g.bank} · {g.number}</b>
                  <span style={{ fontSize: t.slug === 'pixel' ? 9 : 13, color: t.muted }}>a.n. {g.holder}</span>
                </span>
                <button onClick={() => copy(i, g.number)} aria-live="polite" style={btn(t, copied !== i, { minHeight: 44, padding: '8px 14px', fontSize: t.slug === 'pixel' ? 9 : 13, flex: 'none' })}>{copied === i ? 'Tersalin ✓' : 'Salin'}</button>
              </div>
            ))}
          </div>
        </div>
      </Reveal>
    </section>
  )
}

function Wishes({ t, mode, slug, token, guestName, initialWishes }: { t: Theme } & Props) {
  const [list, setList] = useState<Wish[]>(initialWishes || [])
  const [name, setName] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [sending, setSending] = useState(false)
  const [reported, setReported] = useState<Record<string, boolean>>({})
  const [showAll, setShowAll] = useState(false)
  useEffect(() => { setList(initialWishes || []) }, [initialWishes])
  const send = async () => {
    setErr('')
    const nm = guestName || name.trim()
    if (!nm) { setErr('Isi nama Anda dulu ya'); return }
    if (!msg.trim()) { setErr('Tulis ucapan Anda'); return }
    if (mode !== 'live') { setList([{ id: 'p' + Date.now(), name: nm, message: msg.trim(), created_at: new Date().toISOString() }, ...list]); setMsg(''); return }
    setSending(true)
    try {
      const r = await api<{ wish: Wish }>(`/v1/public/${slug}/wishes${token ? '?g=' + encodeURIComponent(token) : ''}`, { method: 'POST', body: { name: nm, message: msg.trim() } })
      setList([r.wish, ...list])
      setMsg('')
    } catch (e) { setErr(errMsg(e)) } finally { setSending(false) }
  }
  const report = async (id: string) => {
    setReported({ ...reported, [id]: true })
    if (mode === 'live') api(`/v1/public/${slug}/wishes/${id}/report`, { method: 'POST' }).catch(() => {})
  }
  const shown = useMemo(() => (showAll ? list : list.slice(0, 6)), [list, showAll])
  return (
    <section id="ucapan" style={{ padding: '40px 20px' }}>
      <SectionTitle t={t} kicker={`${list.length} ucapan`}>Ucapan &amp; doa</SectionTitle>
      <Reveal>
        <div style={{ ...card(t), display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
          {!guestName && <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600, color: t.muted }}>Nama<input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} style={fieldStyle(t)} autoComplete="name" /></label>}
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600, color: t.muted }}>
            <span style={{ display: 'flex', justifyContent: 'space-between' }}>Ucapan {guestName ? `dari ${guestName}` : ''}<span style={{ fontWeight: 400 }}>{msg.length}/500</span></span>
            <textarea value={msg} maxLength={500} rows={3} onChange={(e) => setMsg(e.target.value)} style={{ ...fieldStyle(t), resize: 'vertical' }} placeholder="Selamat menempuh hidup baru…" />
          </label>
          {err && <p role="alert" style={{ margin: 0, color: '#B42318', fontSize: 14 }}>{err}</p>}
          <button onClick={send} disabled={sending} className="press" style={btn(t, true)}>{sending ? 'Mengirim…' : 'Kirim ucapan'}</button>
        </div>
      </Reveal>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} aria-live="polite">
        {shown.map((w) => (
          <div key={w.id} className="wish-in" style={{ ...card(t, { padding: 16 }), display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <b style={{ fontSize: t.slug === 'pixel' ? 10 : 14 }}>{w.name}</b>
              <span style={{ fontSize: 12, color: t.muted }}>{relTime(w.created_at)}</span>
            </div>
            <span style={{ fontSize: t.slug === 'pixel' ? 10 : 15, color: t.muted, lineHeight: 1.55, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{w.message}</span>
            <button onClick={() => report(w.id)} disabled={reported[w.id]} style={{ alignSelf: 'flex-end', display: 'flex', alignItems: 'center', gap: 4, background: 'none', border: 0, color: t.muted, fontSize: 12, cursor: 'pointer', minHeight: 32, fontFamily: 'inherit', opacity: 0.75 }}>{I.flag}{reported[w.id] ? 'Dilaporkan' : 'Laporkan'}</button>
          </div>
        ))}
        {list.length === 0 && <p style={{ textAlign: 'center', color: t.muted, fontSize: 14 }}>Jadilah yang pertama mengirim ucapan.</p>}
        {list.length > 6 && !showAll && <button onClick={() => setShowAll(true)} style={btn(t, false)}>Lihat semua ({list.length})</button>}
      </div>
    </section>
  )
}
