'use client'
/**
 * Motion Story (themes 31–33, "Cerita Bergerak"): the invitation as a sequence of full-height scenes, after the
 * business team's motion reference. Each scene plays its choreography once it scrolls into view: the camera
 * pulls back from the doves, pans across the storybook garden, portraits swing in on their nails, the heart is
 * drawn round the date, stickers pop and then idle. Everything is CSS transform/opacity/stroke animation (no
 * video, no canvas), so it stays light, sharp and respects "reduce motion".
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Content } from '@/lib/types'
import type { CoverProps } from '../covers/types'
import { I, Lightbox, icsFor, useCountdown } from '../shared'
import { directionsUrl, eventStart, longDate, primaryEvent, timeRange, venueLine } from '@/lib/format'
import { Blossom, Bow, Butterfly, Clover, DoodleFlower, DovesRings, GardenScene, GiftEnvelope, GoldFrame, Heart, Ribbon, RingDoodle, RoomScene, Sparkle, petOf, StampFrame, Stickers, Tulips, WeekStrip } from './art'
import { STORY_LOOKS, storyLookOf, type StoryLook } from './looks'
import { CameraReel, useReducedMotion } from './camera'
import { openingReel } from './reel'
import { calendarShot, coupleShot, galleryShot, storyShot } from './sections'

type Mode = 'live' | 'preview' | 'demo'
const d = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties
const SCRIPT = 'var(--f-yellowtail), cursive'
const BODY = 'var(--f-mali), system-ui, sans-serif'

/** Paper background with soft fibres; on the root of every story surface. */
export const paperStyle = (L: StoryLook): CSSProperties => ({
  background: L.paper,
  backgroundImage: `radial-gradient(circle at 20% 30%, ${L.grain}55 0 1px, transparent 1.6px), radial-gradient(circle at 70% 80%, ${L.grain}66 0 1px, transparent 1.4px), radial-gradient(120% 80% at 50% 0%, #ffffff${L.time === 'night' ? '08' : '40'}, transparent 70%)`,
  backgroundSize: '23px 23px, 31px 31px, 100% 100%',
  color: L.text,
  fontFamily: BODY,
})

// ---------- scene shell ----------
/** False while the cover is still up: scenes behind it must not play their entrance yet. */
const Ready = createContext(true)

function Scene({ id, label, children, style, full = true }: { id?: string; label: string; children: ReactNode; style?: CSSProperties; full?: boolean }) {
  const ref = useRef<HTMLElement>(null)
  const ready = useContext(Ready)
  const [inView, setIn] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || !ready) return
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { setIn(true); io.disconnect() } }), { rootMargin: '0px 0px -28% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [ready])
  return (
    <section ref={ref} id={id} aria-label={label} className={'st-scene' + (inView ? ' in' : '')}
      style={{ position: 'relative', overflow: 'hidden', minHeight: full ? 'var(--st-h, 100svh)' : undefined, display: 'flex', flexDirection: 'column', justifyContent: 'center', ...style, ...(full ? { paddingBottom: 92 } : {}) }}>
      {children}
    </section>
  )
}

/** Brush-script text that writes itself on (left-to-right wipe), then keeps a faint shimmer. */
function Script({ children, size, color, delay = 0, as = 'h2', style }: { children: ReactNode; size: number; color: string; delay?: number; as?: 'h1' | 'h2' | 'p' | 'div'; style?: CSSProperties }) {
  const Tag = as
  return <Tag className="st-a st-write" style={{ display: 'inline-block', margin: 0, fontFamily: SCRIPT, fontWeight: 400, fontSize: size, lineHeight: 1.05, color, ...d(delay), ...style }}>{children}</Tag>
}

/** Shrink a script line so long names stay on screen (≈ chars that fit at the base size on a phone). */
const fit = (text: string, base: number, chars: number) => Math.max(Math.round(base * 0.55), Math.min(base, Math.round((base * chars) / Math.max(1, text.length))))

const Rise = ({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: CSSProperties }) => <div className="st-a st-rise" style={{ ...d(delay), ...style }}>{children}</div>

function useStoryHeight() {
  const ref = useRef<HTMLDivElement>(null)
  const [h, setH] = useState<number | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const root = el.closest('.inv') as HTMLElement | null
    const embedded = !!root && getComputedStyle(root).overflowY === 'auto'
    const measure = () => setH(Math.min(920, Math.max(560, embedded && root ? root.clientHeight : window.innerHeight)))
    measure()
    const ro = new ResizeObserver(measure)
    if (embedded && root) ro.observe(root)
    window.addEventListener('resize', measure)
    return () => { ro.disconnect(); window.removeEventListener('resize', measure) }
  }, [])
  return { ref, style: (h ? { '--st-h': `${h}px` } : {}) as CSSProperties }
}

// ---------- cover ----------
function StoryCover({ L, c, guest, onOpen }: CoverProps & { L: StoryLook }) {
  const e = primaryEvent(c)
  return (
    <div className="st st-scene in" style={{ ...paperStyle(L), position: 'absolute', inset: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '24px 28px' }}>
      <Stickers items={[
        { node: <Bow c={L.pink} c2={L.pinkDeep} s={74} />, style: { left: '7%', top: '6%' }, delay: 100 },
        { node: <Butterfly c={L.pink} c2={L.inkSoft} s={34} />, style: { right: '20%', top: '6%' }, delay: 260 },
        { node: <Butterfly c={L.lilac} c2={L.inkSoft} s={26} />, style: { right: '10%', top: '11%' }, delay: 380 },
        { node: <Sparkle c={L.gold} s={20} />, style: { left: '40%', top: '15%' }, delay: 500, idle: 'twinkle' },
        { node: <Sparkle c={L.gold} s={14} />, style: { right: '14%', top: '28%' }, delay: 620, idle: 'twinkle' },
        { node: <Sparkle c={L.gold} s={18} />, style: { left: '12%', top: '52%' }, delay: 700, idle: 'twinkle' },
        { node: <Sparkle c={L.gold} s={14} />, style: { right: '12%', top: '58%' }, delay: 760, idle: 'twinkle' },
        { node: <Tulips c={L.pink} c2={L.pinkDeep} leaf={L.leafDeep} s={56} />, style: { left: '8%', bottom: '8%' }, delay: 820 },
        { node: <Blossom c={L.pink} c2={L.pinkDeep} core={L.gold} s={58} />, style: { right: '8%', bottom: '12%' }, delay: 900 },
        { node: <Sparkle c={L.gold} s={16} />, style: { left: '38%', bottom: '14%' }, delay: 980, idle: 'twinkle' },
      ]} />
      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <svg className="st-a st-fade" style={d(300)} width="230" height="46" viewBox="0 0 230 46" aria-hidden="true">
          <defs><path id={`arc-${L.key}`} d="M10 44Q115 -6 220 44" /></defs>
          <text fill={L.ink} style={{ fontFamily: BODY, fontSize: 15, letterSpacing: '0.24em', fontWeight: 600 }}><textPath href={`#arc-${L.key}`} startOffset="50%" textAnchor="middle">THE WEDDING OF</textPath></text>
        </svg>
        <h1 style={{ margin: '4px 0 0', fontWeight: 400 }}>
          <Script as="div" size={fit(c.bride.nickname, 64, 9)} color={L.ink} delay={600}>{c.bride.nickname}</Script>
          <Script as="div" size={fit('& ' + c.groom.nickname, 58, 10)} color={L.ink} delay={1100} style={{ marginTop: -6 }}>&amp; {c.groom.nickname}</Script>
        </h1>
        {e?.date && <Rise delay={1500} style={{ marginTop: 14, fontSize: 13, letterSpacing: '0.18em', textTransform: 'uppercase', color: L.text }}>{longDate(e.date)}</Rise>}
        <Rise delay={1750} style={{ marginTop: 30, padding: '14px 22px', borderRadius: 18, background: `${L.card}CC`, border: `1.5px dashed ${L.pinkDeep}88`, minWidth: 220 }}>
          <div style={{ fontSize: 12, color: L.text, opacity: 0.85 }}>Kepada Yth. Bapak/Ibu/Saudara/i</div>
          <div style={{ fontSize: 18, fontWeight: 600, color: L.ink, marginTop: 4 }}>{guest || 'Tamu Undangan'}</div>
        </Rise>
        <Rise delay={2000} style={{ marginTop: 22 }}>
          <button onClick={onOpen} className="st-cta" style={{ fontFamily: BODY, fontWeight: 600, fontSize: 15, minHeight: 48, padding: '0 28px', borderRadius: 999, border: 0, cursor: 'pointer', background: L.ink, color: L.paper, display: 'inline-flex', alignItems: 'center', gap: 10, boxShadow: `0 10px 24px ${L.ink}44` }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6l9-6" /></svg>
            Buka undangan
          </button>
        </Rise>
      </div>
    </div>
  )
}
export const MerpatiCover = (p: CoverProps) => <StoryCover L={STORY_LOOKS.merpati} {...p} />
export const SenjaCover = (p: CoverProps) => <StoryCover L={STORY_LOOKS.senja} {...p} />
export const MalamCover = (p: CoverProps) => <StoryCover L={STORY_LOOKS.malam} {...p} />

// ---------- scenes ----------
export function StoryTop({ slug, c, guest, mode, ready = true }: { slug: string; c: Content; guest: string | null; mode: Mode; ready?: boolean }) {
  const L = storyLookOf(slug)
  const h = useStoryHeight()
  const [lb, setLb] = useState<number | null>(null)
  const e = primaryEvent(c)
  const date = eventStart(e)
  const cd = useCountdown(date)
  const gallery = c.gallery.slice(0, 7)
  const reduced = useReducedMotion()
  const camera = !!L.camera && !reduced
  const shots = useMemo(() => (camera ? openingReel(L, c, guest) : []), [camera, L, c, guest])
  const pet = petOf(c.story_pet)
  const sec = useMemo(() => {
    if (!camera) return null
    const photos = c.gallery.slice(0, 7)
    return { couple: [coupleShot(L, c, pet)], cal: calendarShot(L, c), story: storyShot(L, c, pet), gal: galleryShot(L, photos, setLb) }
  }, [camera, L, c, pet])
  return (
    <Ready.Provider value={ready}>
    <div ref={h.ref} className="st" style={{ ...paperStyle(L), ...h.style }}>
      {/* 1–2 · as a camera reel (doves → garden → through the door → room), or as stacked scenes */}
      {camera && <CameraReel id="sampul" L={L} shots={shots} ready={ready} />}
      {!camera && <>
      {/* 1 · doves: the camera starts on the rings and pulls back */}
      <Scene id="sampul" label="Pembuka" style={{ alignItems: 'center', textAlign: 'center', padding: '40px 20px' }}>
        <Stickers items={[
          { node: <DoodleFlower c={L.lilac} s={30} />, style: { left: '46%', top: '9%' }, delay: 2000, idle: 'spin' },
          { node: <Sparkle c={L.gold} s={22} />, style: { left: '8%', top: '8%' }, delay: 2100, idle: 'twinkle' },
          { node: <Sparkle c={L.gold} s={18} />, style: { right: '9%', top: '12%' }, delay: 2200, idle: 'twinkle' },
          { node: <DoodleFlower c={L.lilac} s={24} />, style: { right: '8%', top: '62%' }, delay: 2300, idle: 'spin' },
          { node: <Heart c={L.pink} star={L.ink} s={46} />, style: { left: '7%', bottom: '12%' }, delay: 2400 },
          { node: <DoodleFlower c={L.lilac} s={22} />, style: { right: '24%', bottom: '9%' }, delay: 2500, idle: 'spin' },
          { node: <Sparkle c={L.gold} s={16} />, style: { right: '8%', bottom: '18%' }, delay: 2600, idle: 'twinkle' },
        ]} />
        <div className="st-a st-camzoom" style={{ position: 'relative', zIndex: 1, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', transformOrigin: '50% 30%' }}>
          <DovesRings L={L} w={320} />
          <Script size={fit(`${c.bride.nickname} & ${c.groom.nickname}`, 50, 13)} color={L.ink} delay={1300} style={{ marginTop: 18 }}>{c.bride.nickname} &amp; {c.groom.nickname}</Script>
          <Script as="p" size={34} color={L.ink} delay={1900} style={{ marginTop: 10, lineHeight: 1.15 }}>akhirnya mengikat<br />janji suci!</Script>
          {e?.date && <Rise delay={2500} style={{ marginTop: 18, fontSize: 13, letterSpacing: '0.16em', textTransform: 'uppercase' }}>{longDate(e.date)}</Rise>}
        </div>
      </Scene>

      {/* 2 · storybook garden: pan from the tree to the door, then pull back */}
      <Scene label="Salam pembuka" style={{ justifyContent: 'flex-end' }}>
        <Stickers items={[
          { node: <Butterfly c={L.pink} c2={L.inkSoft} s={34} />, style: { left: '14%', top: '10%' }, delay: 600 },
          { node: <Butterfly c={L.lilac} c2={L.inkSoft} s={26} />, style: { right: '18%', top: '18%' }, delay: 900 },
          { node: <Sparkle c={L.gold} s={18} />, style: { left: '46%', top: '7%' }, delay: 1100, idle: 'twinkle' },
          { node: <Sparkle c={L.gold} s={14} />, style: { right: '8%', top: '6%' }, delay: 1300, idle: 'twinkle' },
          { node: <Heart c={L.pink} s={26} />, style: { left: '64%', top: '30%' }, delay: 1500 },
        ]} />
        <div style={{ position: 'relative', width: '100%', overflow: 'hidden', paddingTop: 20 }}>
          <div className="st-a st-pan" style={{ transformOrigin: '0 100%' }}><GardenScene L={L} pet={pet} /></div>
        </div>
        <div style={{ position: 'relative', textAlign: 'center', padding: '18px 30px 10px' }}>
          <Stickers items={[
            { node: <DoodleFlower c={L.pinkDeep} s={28} />, style: { left: 6, bottom: 0 }, delay: 3600, idle: 'spin' },
            { node: <DoodleFlower c={L.lilac} s={28} />, style: { right: 6, bottom: 0 }, delay: 3700, idle: 'spin' },
            { node: <Sparkle c={L.gold} s={16} />, style: { right: 20, top: 0 }, delay: 3800, idle: 'twinkle' },
          ]} />
          <Rise delay={3400}><p style={{ margin: 0, fontSize: 15, lineHeight: 1.8, letterSpacing: '0.02em', color: L.text }}>{c.opening || 'Dengan memohon rahmat Tuhan Yang Maha Esa, kami bermaksud menyelenggarakan pernikahan kami.'}</p></Rise>
        </div>
      </Scene>

      </>}

      {/* 3 · portraits: a camera shot along the portrait wall, or two stacked scenes */}
      {sec && <CameraReel id="mempelai" L={L} shots={sec.couple} ready={ready} hint={false} />}
      {!sec && ([['bride', 'Mempelai wanita', 'mempelai'], ['groom', 'Mempelai pria', undefined]] as const).map(([k, label, id], i) => {
        const p = c[k]
        const photo = k === 'bride' ? c.bride_photo : c.groom_photo
        return (
          <Scene key={k} id={id} label={label} style={{ alignItems: 'center', textAlign: 'center', padding: '44px 24px' }}>
            <Stickers items={[
              { node: <Sparkle c={L.gold} s={18} />, style: { left: i ? '76%' : '12%', top: '10%' }, delay: 900, idle: 'twinkle' },
              { node: <Heart c={L.pink} s={28} />, style: { left: i ? '12%' : '80%', top: '18%' }, delay: 1000 },
              { node: <Clover c={L.leaf} s={26} />, style: { left: i ? '80%' : '10%', bottom: '14%' }, delay: 1100 },
            ]} />
            <Rise delay={100} style={{ fontSize: 12, letterSpacing: '0.24em', textTransform: 'uppercase', color: L.text }}>{label}</Rise>
            <h3 style={{ margin: '8px 0 18px', fontWeight: 600, fontSize: 24, color: L.ink, letterSpacing: '0.04em', ...d(200) }} className="st-a st-rise">{p.full_name || p.nickname}</h3>
            <div className={'st-a ' + (i ? 'st-swingR' : 'st-swing')} style={{ ...d(350), transformOrigin: '50% 0' }}>
              <GoldFrame L={L} src={photo} alt={`Foto ${p.nickname}`} initial={(p.nickname || '?').slice(0, 1)} w={196} />
            </div>
            {p.parents && <Rise delay={1200} style={{ marginTop: 20, fontSize: 14, lineHeight: 1.7, maxWidth: 300 }}>{p.parents}</Rise>}
            {p.instagram && <Rise delay={1350} style={{ marginTop: 8 }}><a href={`https://instagram.com/${p.instagram.replace(/^@/, '')}`} target="_blank" rel="noopener noreferrer" style={{ color: L.ink, fontWeight: 600, fontSize: 14 }}>@{p.instagram.replace(/^@/, '')}</a></Rise>}
          </Scene>
        )
      })}

      {/* 4 · cosy room + quote (inside the camera reel when that is on) */}
      {!camera && <Scene label="Rumah kecil kami" style={{ padding: '40px 18px', textAlign: 'center' }}>
        <div aria-hidden="true" style={{ position: 'absolute', top: '10%', left: '50%', width: 0, height: 0 }}>
          {[0, 1, 2].map((k) => <div key={k} className="st-heartup" style={{ position: 'absolute', left: (k - 1) * 22, animationDelay: `${1.2 + k * 0.9}s` }}><Heart c={L.pinkDeep} s={16 + k * 4} /></div>)}
        </div>
        <div style={{ position: 'relative', zIndex: 1 }}><RoomScene L={L} bride={c.bride_photo} groom={c.groom_photo} pet={pet} /></div>
        {c.quote && (
          <Rise delay={1500} style={{ position: 'relative', zIndex: 1, margin: '18px auto 0', maxWidth: 340, padding: '18px 20px', borderRadius: 20, background: `${L.card}D9`, border: `1.5px dashed ${L.pinkDeep}66` }}>
            <span aria-hidden="true" style={{ fontFamily: SCRIPT, fontSize: 40, lineHeight: 0.6, color: L.pinkDeep, display: 'block' }}>&ldquo;</span>
            <p style={{ margin: '4px 0 0', fontSize: 14, lineHeight: 1.8 }}>{c.quote}</p>
          </Rise>
        )}
      </Scene>}

      {/* 5 · save the date: the desk calendar shot, then the details */}
      {sec?.cal && <CameraReel L={L} shots={[sec.cal]} ready={ready} hint={false} />}
      {c.events.length > 0 && (
        <Scene id="acara" label="Acara" style={{ alignItems: 'center', textAlign: 'center', padding: '48px 22px' }}>
          <Stickers items={[
            { node: <Clover c={L.leaf} s={30} />, style: { left: '8%', top: '6%' }, delay: 200 },
            { node: <Heart c={L.pink} s={26} />, style: { right: '10%', top: '7%' }, delay: 300 },
            { node: <Sparkle c={L.gold} s={18} />, style: { left: '14%', top: '20%' }, delay: 400, idle: 'twinkle' },
            { node: <Sparkle c={L.gold} s={16} />, style: { right: '12%', top: '22%' }, delay: 450, idle: 'twinkle' },
            { node: <DoodleFlower c={L.lilac} s={26} />, style: { left: '6%', bottom: '5%' }, delay: 500, idle: 'spin' },
            { node: <Tulips c={L.pink} c2={L.pinkDeep} leaf={L.leafDeep} s={40} />, style: { right: '6%', bottom: '4%' }, delay: 550 },
          ]} />
          {sec?.cal ? <Script size={44} color={L.ink} delay={150}>Rangkaian acara</Script> : <Script size={58} color={L.ink} delay={150} style={{ lineHeight: 0.95 }}>Save<br />the date</Script>}
          {date && !sec?.cal && <>
            <Rise delay={500} style={{ marginTop: 16, fontSize: 13, fontWeight: 600, letterSpacing: '0.3em', textTransform: 'uppercase' }}>{date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</Rise>
            <svg aria-hidden="true" width="230" height="10" viewBox="0 0 230 10" style={{ margin: '6px 0 10px' }}><path className="st-a st-draw" style={d(600)} pathLength={1} d="M2 6c40-6 80 4 120-1s70-2 106 1" stroke={L.pinkDeep} strokeWidth="3" fill="none" strokeLinecap="round" /></svg>
            <Rise delay={650} style={{ width: '100%' }}><WeekStrip L={L} date={date} /></Rise>
          </>}
          <div style={{ display: 'grid', gridTemplateColumns: c.events.length === 2 ? '1fr auto 1fr' : '1fr', alignItems: 'start', gap: 10, width: '100%', maxWidth: 360, marginTop: 22 }}>
            {c.events.map((ev, i) => (
              <EventBlock key={i} L={L} c={c} ev={ev} i={i} mode={mode} showDate={!!ev.date && ev.date !== e?.date} sep={c.events.length === 2 && i === 0} />
            ))}
          </div>
          {sameVenue(c) && e && <VenueBlock L={L} ev={e} delay={1500} />}
          {cd && !cd.done && (
            <Rise delay={1700} style={{ display: 'flex', gap: 8, marginTop: 22 }}>
              {[['Hari', cd.d], ['Jam', cd.h], ['Menit', cd.m], ['Detik', cd.s]].map(([k, v]) => (
                <div key={k} style={{ minWidth: 60, padding: '10px 6px', borderRadius: 14, background: `${L.card}CC`, border: `1.5px solid ${L.pink}` }}>
                  <div style={{ fontSize: 22, fontWeight: 600, color: L.ink, fontVariantNumeric: 'tabular-nums' }}>{v}</div>
                  <div style={{ fontSize: 10, letterSpacing: '.12em', textTransform: 'uppercase' }}>{k}</div>
                </div>
              ))}
            </Rise>
          )}
        </Scene>
      )}

      {/* 6 · story: the camera walks the path from signpost to signpost, or a timeline */}
      {sec?.story && <CameraReel L={L} shots={[sec.story]} ready={ready} hint={false} />}
      {!sec?.story && c.story.length > 0 && (
        <Scene label="Kisah kami" full={false} style={{ padding: '56px 24px' }}>
          <Script size={46} color={L.ink} style={{ textAlign: 'center', marginBottom: 22 }}>Kisah kami</Script>
          <div style={{ position: 'relative', maxWidth: 360, margin: '0 auto', paddingLeft: 30 }}>
            <svg aria-hidden="true" width="12" height="100%" viewBox="0 0 12 100" preserveAspectRatio="none" style={{ position: 'absolute', left: 8, top: 6, bottom: 6, height: 'calc(100% - 12px)' }}>
              <path className="st-a st-draw" style={d(300)} pathLength={1} d="M6 0C10 20 2 40 6 60S10 90 6 100" stroke={L.pinkDeep} strokeWidth="2" strokeDasharray="0.02 0.02" fill="none" vectorEffect="non-scaling-stroke" />
            </svg>
            {c.story.map((s, i) => (
              <Rise key={i} delay={400 + i * 260} style={{ position: 'relative', marginBottom: 20 }}>
                <span aria-hidden="true" style={{ position: 'absolute', left: -32, top: 2 }}><Heart c={i % 2 ? L.lilac : L.pink} s={22} /></span>
                {s.date && <div style={{ fontSize: 12, letterSpacing: '.14em', textTransform: 'uppercase', opacity: 0.8 }}>{s.date}</div>}
                <div style={{ fontWeight: 600, fontSize: 17, color: L.ink, margin: '2px 0 4px' }}>{s.title}</div>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7 }}>{s.text}</p>
              </Rise>
            ))}
          </div>
        </Scene>
      )}

      {/* 7 · gallery: polaroids on a cork board the camera hops across, or a stamp collage */}
      {sec?.gal && <CameraReel id="galeri" L={L} shots={[sec.gal]} ready={ready} hint={false} />}
      {sec?.gal && lb !== null && <Lightbox photos={gallery} idx={lb} setIdx={setLb} />}
      {!sec?.gal && gallery.length > 0 && (
        <Scene id="galeri" label="Galeri" style={{ padding: '48px 16px', alignItems: 'center' }}>
          <Stickers items={[
            { node: <Bow c={L.lilac} c2={L.inkSoft} s={60} />, style: { left: '5%', top: '3%' }, delay: 100 },
            { node: <Heart c={L.pinkDeep} star={L.ink} s={38} />, style: { right: '8%', top: '4%' }, delay: 200 },
            { node: <Sparkle c={L.gold} s={36} />, style: { left: '4%', bottom: '16%' }, delay: 300, idle: 'twinkle' },
            { node: <Clover c={L.leaf} s={30} />, style: { right: '8%', bottom: '18%' }, delay: 400 },
          ]} />
          <Script size={44} color={L.ink} delay={100} style={{ textAlign: 'center', marginTop: 34 }}>Momen kami</Script>
          <div style={{ position: 'relative', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 14, maxWidth: 360, margin: '22px auto 0' }}>
            {gallery.map((src, i) => {
              const kinds = ['stamp', 'wavy', 'oval', 'stamp', 'wavy', 'stamp', 'oval'] as const
              const sizes = [[150, 110], [120, 150], [120, 120], [110, 140], [150, 110], [120, 150], [110, 110]]
              const cols = [L.leafLight, L.pink, L.pinkDeep, L.goldLight, L.leafLight, L.pink, L.lilac]
              const [w, hh] = sizes[i % sizes.length]
              return (
                <div key={i} className="st-a st-pop" style={{ ...d(300 + i * 150), transform: `rotate(${[-4, 3, -2, 5, -3, 2, -5][i % 7]}deg)` }}>
                  <StampFrame src={src} alt={`Foto ${i + 1}`} kind={kinds[i % kinds.length]} color={cols[i % cols.length]} w={w} h={hh} onClick={() => setLb(i)} />
                </div>
              )
            })}
          </div>
          {lb !== null && <Lightbox photos={gallery} idx={lb} setIdx={setLb} />}
        </Scene>
      )}
    </div>
    </Ready.Provider>
  )
}

function sameVenue(c: Content) {
  const v = c.events.map((e) => venueLine(e))
  return v.length > 0 && v.every((x) => x === v[0])
}

function EventBlock({ L, c, ev, i, mode, showDate, sep }: { L: StoryLook; c: Content; ev: Content['events'][number]; i: number; mode: Mode; showDate: boolean; sep: boolean }) {
  const ics = icsFor(c, ev)
  return (
    <>
      <Rise delay={900 + i * 200}>
        <div style={{ fontSize: 13, fontWeight: 600, letterSpacing: '.2em', textTransform: 'uppercase', color: L.ink }}>{ev.title}</div>
        {showDate && <div style={{ fontSize: 13, marginTop: 4 }}>{longDate(ev.date)}</div>}
        <div style={{ fontSize: 15, marginTop: 6 }}>{timeRange(ev)}</div>
        {!sameVenue(c) && <VenueBlock L={L} ev={ev} delay={0} compact />}
        {ics && mode !== 'preview' && (
          <a href={`data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`} download={`${ev.title}.ics`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 10, minHeight: 40, fontSize: 12, color: L.ink, fontWeight: 600 }}>{I.cal} Simpan tanggal</a>
        )}
      </Rise>
      {sep && <div className="st-a st-pop" style={{ ...d(1000), paddingTop: 6 }}><Bow c={L.card} c2={L.ink} s={38} /></div>}
    </>
  )
}

function VenueBlock({ L, ev, delay, compact }: { L: StoryLook; ev: Content['events'][number]; delay: number; compact?: boolean }) {
  const url = directionsUrl(ev)
  return (
    <Rise delay={delay} style={{ marginTop: compact ? 10 : 22, maxWidth: 320 }}>
      {!compact && <svg aria-hidden="true" width="30" height="30" viewBox="0 0 30 30" fill="none" stroke={L.ink} strokeWidth="1.8" strokeLinejoin="round"><path d="M5 14L15 5l10 9v11H5z" /><path d="M12 25v-7h6v7" /></svg>}
      <div style={{ fontWeight: 700, fontSize: compact ? 13 : 15, letterSpacing: '.08em', textTransform: 'uppercase', color: L.ink, marginTop: 4 }}>{ev.venue}</div>
      {ev.address && <div style={{ fontSize: 13, lineHeight: 1.6, marginTop: 2 }}>{ev.address}</div>}
      {url && <a href={url} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 12, minHeight: 44, padding: '0 18px', borderRadius: 999, background: L.ink, color: L.paper, fontWeight: 600, fontSize: 13, textDecoration: 'none' }}>{I.pin} Lihat lokasi</a>}
    </Rise>
  )
}

// ---------- wrappers for the shared RSVP / gifts / wishes blocks ----------
export function StoryBlock({ slug, kind, children }: { slug: string; kind: 'rsvp' | 'gifts' | 'wishes'; children: ReactNode }) {
  const L = storyLookOf(slug)
  return (
    <div className="st" style={paperStyle(L)}>
      <Scene label={kind === 'rsvp' ? 'Konfirmasi kehadiran' : kind === 'gifts' ? 'Tanda kasih' : 'Ucapan'} full={false} style={{ paddingTop: kind === 'gifts' ? 30 : 10 }}>
        <Stickers items={kind === 'gifts' ? [
          { node: <Ribbon c={L.lilac} w={120} />, style: { right: 0, top: 0 }, delay: 0, idle: 'none' },
          { node: <Sparkle c={L.gold} s={16} />, style: { left: '10%', top: 30 }, delay: 300, idle: 'twinkle' },
        ] : [
          { node: <Sparkle c={L.gold} s={16} />, style: { left: '8%', top: 24 }, delay: 200, idle: 'twinkle' },
          { node: <DoodleFlower c={L.lilac} s={24} />, style: { right: '8%', top: 30 }, delay: 300, idle: 'spin' },
        ]} />
        {kind === 'gifts' && <div style={{ display: 'flex', justifyContent: 'center', marginBottom: -10 }}><GiftEnvelope L={L} /></div>}
        <div className="st-a st-rise" style={d(250)}>{children}</div>
      </Scene>
    </div>
  )
}

export function StoryClosing({ slug, c, mode }: { slug: string; c: Content; mode: Mode }) {
  const L = storyLookOf(slug)
  const h = useStoryHeight()
  return (
    <div ref={h.ref} className="st" style={{ ...paperStyle(L), ...h.style }}>
      <Scene label="Penutup" style={{ alignItems: 'center', textAlign: 'center', padding: '56px 24px 130px' }}>
        <Stickers items={[
          { node: <Bow c={L.lilac} c2={L.inkSoft} s={64} />, style: { left: '6%', top: '6%' }, delay: 100 },
          { node: <Heart c={L.pinkDeep} star={L.ink} s={40} />, style: { right: '10%', top: '8%' }, delay: 200 },
          { node: <Sparkle c={L.gold} s={40} />, style: { left: '8%', top: '52%' }, delay: 300, idle: 'twinkle' },
          { node: <Clover c={L.leaf} s={30} />, style: { right: '10%', top: '56%' }, delay: 400 },
          { node: <DoodleFlower c={L.lilac} s={24} />, style: { left: '14%', bottom: '18%' }, delay: 500, idle: 'spin' },
          { node: <Sparkle c={L.gold} s={16} />, style: { right: '18%', bottom: '22%' }, delay: 600, idle: 'twinkle' },
        ]} />
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          {c.couple_photo && <div className="st-a st-pop" style={{ ...d(200), transform: 'rotate(-3deg)', marginBottom: 22 }}><StampFrame src={c.couple_photo} alt={`${c.bride.nickname} & ${c.groom.nickname}`} kind="wavy" color={L.leafLight} w={210} h={160} /></div>}
          <Script size={44} color={L.ink} delay={400} style={{ lineHeight: 1.05 }}>Sampai jumpa<br />di hari bahagia kami!</Script>
          <Rise delay={1100} style={{ marginTop: 18, fontSize: 14, lineHeight: 1.8, maxWidth: 300 }}>Merupakan kehormatan dan kebahagiaan bagi kami apabila Anda berkenan hadir dan memberikan doa restu.</Rise>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 22 }}>
            <Script size={fit(`${c.bride.nickname} & ${c.groom.nickname}`, 36, 13)} color={L.ink} delay={1400}>{c.bride.nickname} &amp; {c.groom.nickname}</Script>
            <RingDoodle L={L} />
          </div>
          <Rise delay={1800} style={{ marginTop: 34, fontSize: 12 }}><a href="/" target={mode === 'live' ? '_blank' : undefined} style={{ color: L.text, opacity: 0.8 }}>Dibuat dengan ikatan.live</a></Rise>
        </div>
      </Scene>
    </div>
  )
}
