'use client'
/**
 * Camera shots for the content sections of a Motion Story (after the opening reel): the couple's portrait wall,
 * the desk calendar ("save the date"), the story path with signposts, and the cork board of photos. Same engine and
 * conventions as reel.tsx; text that matters (names, parents, dates, milestones) is shown as screen-space captions
 * so it stays crisp and readable, and photos on the board stay tappable.
 */
import type { CSSProperties, ReactNode } from 'react'
import type { Content } from '@/lib/types'
import { eventStart, longDate, primaryEvent } from '@/lib/format'
import type { Shot } from './camera'
import { Bow, Butterfly, Clover, DoodleFlower, GoldFrame, Heart, Pet, Sparkle, SparkleG, Tree, Tulips, type PetKind } from './art'
import type { StoryLook } from './looks'

const d = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties
const SCRIPT = 'var(--f-yellowtail), cursive'
const BODY = 'var(--f-mali), sans-serif'
const fitPx = (text: string, w: number, max: number) => Math.min(max, (w / Math.max(1, text.length)) * 1.9)

const At = ({ x, y, delay = 0, idle, children }: { x: number; y: number; delay?: number; idle?: 'twinkle' | 'spin' | 'float'; children: ReactNode }) => (
  <div className="st-a st-pop" style={{ position: 'absolute', left: x, top: y, ...d(delay) }}>
    <div className={idle === 'twinkle' ? 'st-twinkle' : idle === 'spin' ? 'st-spinslow' : idle === 'float' ? 'st-float' : undefined}>{children}</div>
  </div>
)
const Svg = ({ w, h, children }: { w: number; h: number; children: ReactNode }) => (
  <svg aria-hidden="true" width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>{children}</svg>
)
const Pt = ({ children }: { children: ReactNode }) => <svg aria-hidden="true" width="1" height="1" style={{ position: 'absolute', overflow: 'visible' }}>{children}</svg>
const Script = ({ children, size, color, style }: { children: ReactNode; size: number; color: string; style?: CSSProperties }) => (
  <div className="st-a st-write" style={{ display: 'inline-block', fontFamily: SCRIPT, fontSize: size, lineHeight: 1.1, color, ...style }}>{children}</div>
)
const Card = ({ L, children }: { L: StoryLook; children: ReactNode }) => (
  <div className="st-a st-rise" style={{ margin: '0 auto', maxWidth: 330, padding: '14px 18px', borderRadius: 18, background: `${L.card}EB`, border: `1.5px dashed ${L.pinkDeep}66`, color: L.text, boxShadow: `0 10px 24px ${L.ink}14` }}>{children}</div>
)

const wallFill = (L: StoryLook) => (L.time === 'night' ? '#26305A' : L.card)
const floorFill = (L: StoryLook) => (L.time === 'night' ? '#3A3360' : L.stoneLight)
const woodFill = (L: StoryLook) => (L.time === 'night' ? '#6B4E3D' : '#C99B6E')

/** Striped wall + picture rail + floor, oversized so parallax never shows an edge. */
function Wall({ L, W, H, floor }: { L: StoryLook; W: number; H: number; floor: number }) {
  return (
    <Svg w={W} h={H}>
      <rect x={-400} y={-300} width={W + 800} height={floor + 300} fill={wallFill(L)} />
      {Array.from({ length: Math.ceil((W + 800) / 40) }, (_, i) => <path key={i} d={`M${-390 + i * 40} -300V${floor}`} stroke={L.grain} strokeWidth="10" opacity={L.time === 'night' ? 0.25 : 0.35} />)}
      <path d={`M-400 110H${W + 400}`} stroke={L.goldDeep} strokeWidth="4" opacity=".5" />
      <rect x={-400} y={floor} width={W + 800} height={H - floor + 400} fill={floorFill(L)} />
      {Array.from({ length: 10 }, (_, i) => <path key={i} d={`M-400 ${floor + 22 + i * 24}H${W + 400}`} stroke={L.stoneDeep} strokeWidth="2" opacity=".25" />)}
      <rect x={-400} y={floor - 8} width={W + 800} height={12} fill={L.goldDeep} opacity=".6" />
    </Svg>
  )
}

/** Bunting across the top of a room. */
function Bunting({ L, W, y = 60 }: { L: StoryLook; W: number; y?: number }) {
  const n = Math.ceil(W / 50) + 2
  return (
    <Svg w={W} h={200}>
      <path d={`M-40 ${y}Q${W / 2} ${y + 90} ${W + 40} ${y}`} stroke={L.goldDeep} strokeWidth="2" fill="none" />
      {Array.from({ length: n }, (_, i) => {
        const t = i / (n - 1), x = -40 + t * (W + 80), yy = y + 4 * 90 * t * (1 - t) * 0.5 * 2 * 0.5
        return <path key={i} className="st-sway" style={{ transformOrigin: `${x}px ${yy}px`, animationDelay: `${i * 0.2}s` }} d={`M${x - 14} ${yy}h28l-14 30z`} fill={[L.pink, L.lilac, L.gold][i % 3]} />
      })}
    </Svg>
  )
}

// ---------- the couple's portrait wall ----------
export function coupleShot(L: StoryLook, c: Content, pet: PetKind): Shot {
  const W = 760, H = 800, FLOOR = 700
  const frames = [
    { k: 'bride' as const, x: 110, label: 'Mempelai wanita', photo: c.bride_photo },
    { k: 'groom' as const, x: 450, label: 'Mempelai pria', photo: c.groom_photo },
  ]
  const FY = 200, FW = 200, FH = 244
  const cap = (k: 'bride' | 'groom', label: string) => {
    const p = c[k]
    const ig = p.instagram?.replace(/^@/, '')
    return (
      <Card L={L}>
        <div style={{ fontSize: 11, letterSpacing: '0.24em', textTransform: 'uppercase' }}>{label}</div>
        <div style={{ fontSize: fitPx(p.full_name || p.nickname, 520, 22), fontWeight: 600, color: L.ink, margin: '4px 0 2px', letterSpacing: '0.03em' }}>{p.full_name || p.nickname}</div>
        {p.parents && <div style={{ fontSize: 13, lineHeight: 1.6 }}>{p.parents}</div>}
        {ig && <a href={`https://instagram.com/${ig}`} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', marginTop: 6, color: L.ink, fontWeight: 600, fontSize: 13, minHeight: 32, lineHeight: '32px' }}>@{ig}</a>}
      </Card>
    )
  }
  return {
    key: 'mempelai', label: 'Mempelai', span: 3.2, world: { w: W, h: H },
    cam: [
      { at: 0, x: 380, y: 400, zoom: 0.62 }, // the whole wall
      { at: 0.14, x: frames[0].x + FW / 2, y: FY + FH / 2 + 50, zoom: 1.25 }, // the bride's portrait
      { at: 0.42, x: frames[0].x + FW / 2, y: FY + FH / 2 + 50, zoom: 1.25 },
      { at: 0.58, x: frames[1].x + FW / 2, y: FY + FH / 2 + 50, zoom: 1.25 }, // slide to the groom
      { at: 0.86, x: frames[1].x + FW / 2, y: FY + FH / 2 + 50, zoom: 1.25 },
      { at: 1, x: 380, y: 420, zoom: 0.66 }, // both of them
    ],
    layers: [
      { depth: 0.85, node: <Wall L={L} W={W} H={H} floor={FLOOR} /> },
      {
        depth: 1,
        node: <>
          <Svg w={W} h={H}>
            {frames.map((f) => <g key={f.k}><circle cx={f.x + FW / 2} cy={FY - 46} r="4" fill={L.goldDeep} /><path d={`M${f.x + FW / 2} ${FY - 46}L${f.x + 36} ${FY + 8}M${f.x + FW / 2} ${FY - 46}L${f.x + FW - 36} ${FY + 8}`} stroke={L.goldDeep} strokeWidth="1.6" /></g>)}
            {frames.map((f) => (
              <g key={'p' + f.k} transform={`translate(${f.x + FW / 2} ${FY + FH + 34})`}>
                <rect x={-66} y={-18} width={132} height={36} rx={8} fill={L.gold} stroke={L.goldDeep} strokeWidth={2.4} />
                <text x={0} y={7} textAnchor="middle" fill={L.ink} style={{ fontFamily: SCRIPT, fontSize: fitPx(c[f.k].nickname, 120, 22) }}>{c[f.k].nickname}</text>
              </g>
            ))}
            <g transform={`translate(380 ${FLOOR}) scale(1.5) translate(-380 ${-FLOOR})`}><Pet kind={pet} tone={1} L={L} x={380} y={FLOOR - 34} /></g>
          </Svg>
          {frames.map((f, i) => (
            <div key={f.k} className={'st-a ' + (i ? 'st-swingR' : 'st-swing')} style={{ position: 'absolute', left: f.x, top: FY, ...d(300 + i * 200), transformOrigin: '50% -46px' }}>
              <GoldFrame L={L} src={f.photo} alt={`Foto ${c[f.k].nickname}`} initial={(c[f.k].nickname || '?').slice(0, 1)} w={FW} />
            </div>
          ))}
          <div aria-hidden="true" style={{ position: 'absolute', left: 380, top: 250 }}>
            {[0, 1, 2].map((k) => <div key={k} className="st-heartup" style={{ position: 'absolute', left: (k - 1) * 22, animationDelay: `${0.8 + k * 0.9}s` }}><Heart c={L.pinkDeep} s={16 + k * 4} /></div>)}
          </div>
        </>,
      },
      {
        depth: 1.35,
        node: <>
          <Bunting L={L} W={W} />
          <At x={-10} y={600} delay={500}><Tulips c={L.pink} c2={L.pinkDeep} leaf={L.leafDeep} s={90} /></At>
          <At x={680} y={620} delay={700}><Clover c={L.leaf} s={44} /></At>
          <At x={40} y={190} delay={800} idle="twinkle"><Sparkle c={L.gold} s={22} /></At>
          <At x={700} y={200} delay={900} idle="twinkle"><Sparkle c={L.gold} s={18} /></At>
        </>,
      },
    ],
    captions: [
      { from: 0.12, to: 0.44, place: 'bottom', node: cap('bride', 'Mempelai wanita') },
      { from: 0.56, to: 0.88, place: 'bottom', node: cap('groom', 'Mempelai pria') },
    ],
  }
}

// ---------- save the date: the desk calendar ----------
export function calendarShot(L: StoryLook, c: Content): Shot | null {
  const e = primaryEvent(c)
  const date = eventStart(e)
  if (!date || !e) return null
  const W = 520, H = 820, TABLE = 470
  const y = date.getFullYear(), m = date.getMonth(), day = date.getDate()
  const lead = (new Date(y, m, 1).getDay() + 6) % 7 // Monday first
  const days = new Date(y, m + 1, 0).getDate()
  const CX = 110, CY = 150, CW = 300, CELLW = 38, CELLH = 30, GX = CX + 17, GY = CY + 92
  const rows = Math.ceil((lead + days) / 7)
  const CH = 92 + rows * CELLH + 18
  const cell = (n: number) => ({ x: GX + ((lead + n - 1) % 7) * CELLW + CELLW / 2, y: GY + Math.floor((lead + n - 1) / 7) * CELLH + CELLH / 2 })
  const target = cell(day)
  const monthName = date.toLocaleDateString('id-ID', { month: 'long' })
  return {
    key: 'kalender', label: 'Save the date', span: 2.6, world: { w: W, h: H },
    cam: [
      { at: 0, x: 260, y: 380, zoom: 1 }, // the desk
      { at: 0.35, x: target.x, y: target.y, zoom: 3.2 }, // find the date
      { at: 0.62, x: target.x, y: target.y, zoom: 3.2 }, // the heart draws itself round it
      { at: 0.86, x: 260, y: 360, zoom: 1.05 },
      { at: 1, x: 260, y: 380, zoom: 1 },
    ],
    layers: [
      {
        depth: 0.8,
        node: <Svg w={W} h={H}>
          <rect x={-400} y={-300} width={W + 800} height={TABLE + 300} fill={wallFill(L)} />
          {Array.from({ length: 34 }, (_, i) => <path key={i} d={`M${-390 + i * 40} -300V${TABLE}`} stroke={L.grain} strokeWidth="10" opacity={L.time === 'night' ? 0.25 : 0.35} />)}
          <g transform="translate(330 30)">
            <rect x="0" y="0" width="150" height="110" rx="10" fill={L.time === 'night' ? '#141B38' : '#DDEFF5'} stroke={L.goldDeep} strokeWidth="5" />
            {L.time === 'night' ? <path d="M98 24a18 18 0 1 0 16 27a14 14 0 1 1-16-27z" fill="#FFF3C4" /> : <circle cx="104" cy="40" r="14" fill={L.gold} opacity=".7" />}
            <path d="M75 0V110M0 55H150" stroke={L.goldDeep} strokeWidth="3.5" />
          </g>
        </Svg>,
      },
      {
        depth: 1,
        node: <Svg w={W} h={H}>
          <rect x={-400} y={TABLE} width={W + 800} height={H - TABLE + 400} fill={woodFill(L)} />
          <rect x={-400} y={TABLE} width={W + 800} height={10} fill="#000" opacity=".12" />
          {[60, 140, 230, 320].map((yy) => <path key={yy} d={`M-400 ${TABLE + yy}c200 6 400-6 600 0s400 6 700 0`} stroke="#000" strokeWidth="2" opacity=".07" fill="none" />)}
          {/* desk calendar on its stand */}
          <path d={`M${CX + 30} ${TABLE}L${CX + CW / 2} ${CY + 40}L${CX + CW - 30} ${TABLE}`} fill={L.stoneDeep} opacity=".55" />
          <ellipse cx={CX + CW / 2} cy={TABLE + 4} rx={CW / 2 + 10} ry={8} fill="#000" opacity=".12" />
          <rect x={CX} y={CY} width={CW} height={CH} rx={10} fill={L.time === 'night' ? '#F4EFE3' : '#FFFDF8'} stroke={L.ink} strokeWidth={2.4} />
          <rect x={CX} y={CY} width={CW} height={52} rx={10} fill={L.pinkDeep} />
          <rect x={CX} y={CY + 40} width={CW} height={12} fill={L.pinkDeep} />
          {Array.from({ length: 9 }, (_, i) => <rect key={i} x={CX + 22 + i * 32} y={CY - 10} width={6} height={20} rx={3} fill={L.stoneDeep} />)}
          <text x={CX + CW / 2} y={CY + 35} textAnchor="middle" fill="#fff" style={{ fontFamily: SCRIPT, fontSize: 26 }}>{monthName} {y}</text>
          {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((w, i) => <text key={w} x={GX + i * CELLW + CELLW / 2} y={GY - 12} textAnchor="middle" fill={L.ink} opacity=".7" style={{ fontFamily: BODY, fontSize: 10, fontWeight: 600 }}>{w}</text>)}
          {Array.from({ length: days }, (_, i) => {
            const p = cell(i + 1), on = i + 1 === day
            return <text key={i} x={p.x} y={p.y + 5} textAnchor="middle" fill={on ? L.pinkDeep : '#4A3B36'} style={{ fontFamily: BODY, fontSize: on ? 15 : 13, fontWeight: on ? 700 : 500 }}>{i + 1}</text>
          })}
          {/* props on the desk */}
          <g transform={`translate(40 ${TABLE - 52})`}>
            <path d="M0 10h44l-4 38c-1 4-4 6-8 6H12c-4 0-7-2-8-6z" fill={L.pink} stroke={L.pinkDeep} strokeWidth="2" />
            <path d="M44 18c12 0 12 20 0 20" fill="none" stroke={L.pinkDeep} strokeWidth="3" />
            <path className="st-sway" d="M14 4c-4-6 4-8 0-14M26 4c-4-6 4-8 0-14" stroke={L.stoneDeep} strokeWidth="2" fill="none" opacity=".5" />
          </g>
          <g transform={`translate(430 ${TABLE - 120})`}>
            <path d="M8 120c-6-30 0-56 22-62c22 6 28 32 22 62z" fill={L.lilac} opacity=".85" />
            <path d="M30 58V10M30 40c-14-6-18-18-16-28M30 30c14-4 18-16 16-26" stroke={L.leafDeep} strokeWidth="3" fill="none" />
            {[[30, 6], [14, 10], [46, 4]].map(([x, yy], i) => <g key={i}><circle cx={x} cy={yy} r="9" fill={[L.pink, L.pinkDeep, L.gold][i]} /><circle cx={x} cy={yy} r="3" fill={L.goldLight} /></g>)}
          </g>
          <g transform={`translate(300 ${TABLE + 70})`}>
            <rect x="-34" y="-10" width="68" height="40" rx="8" fill={L.pinkDeep} />
            <path d="M-34 0h68" stroke="#000" strokeOpacity=".2" />
            <ellipse cx="-9" cy="-8" rx="10" ry="11" fill="none" stroke={L.gold} strokeWidth="4" />
            <ellipse cx="9" cy="-8" rx="10" ry="11" fill="none" stroke={L.gold} strokeWidth="4" />
            <g className="st-glint" style={{ transformOrigin: '16px -20px' }}><SparkleG x={16} y={-20} s={10} c="#FFF6D6" /></g>
          </g>
        </Svg>,
      },
      {
        depth: 1.4,
        node: <>
          <At x={10} y={60} delay={400}><Bow c={L.pink} c2={L.pinkDeep} s={60} /></At>
          <At x={460} y={520} delay={600} idle="twinkle"><Sparkle c={L.gold} s={22} /></At>
          <At x={20} y={560} delay={700} idle="spin"><DoodleFlower c={L.lilac} s={30} /></At>
        </>,
      },
    ],
    tweens: [
      {
        // the heart is drawn round the date as the guest scrolls
        from: 0.36, to: 0.6,
        node: <svg aria-hidden="true" width="1" height="1" style={{ position: 'absolute', left: target.x, top: target.y, overflow: 'visible' }}>
          <path data-heart="" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1} d="M0 18C-16 8-24 0-22-9C-20-17-11-20-5-15C-3-13-1-11 0-9C1-11 3-13 5-15C11-20 20-17 22-9C24 0 16 8 0 18" fill="none" stroke={L.pinkDeep} strokeWidth="2.6" strokeLinecap="round" />
        </svg>,
        apply: (el, t) => el.querySelector('[data-heart]')?.setAttribute('stroke-dashoffset', String(1 - t)),
      },
    ],
    captions: [
      { from: -0.05, to: 0.32, place: 'bottom', node: <Script size={52} color={L.ink} style={{ lineHeight: 0.95, textShadow: `0 2px 0 ${L.card}` }}>Save the date</Script> },
      {
        from: 0.6, to: 1, place: 'bottom', node: <Card L={L}>
          <div style={{ fontFamily: SCRIPT, fontSize: 30, color: L.ink, lineHeight: 1.1 }}>{longDate(e.date)}</div>
          <div style={{ fontSize: 13, marginTop: 4 }}>Catat di kalendermu, ya!</div>
        </Card>,
      },
    ],
  }
}

// ---------- our story: a path with a signpost per milestone ----------
export function storyShot(L: StoryLook, c: Content, pet: PetKind): Shot | null {
  const items = c.story.slice(0, 8)
  const N = items.length
  if (!N) return null
  const STEP = 340, X0 = 340, GROUND = 470, H = 640
  const W = X0 + N * STEP + 100
  const night = L.time === 'night', dusk = L.time === 'dusk'
  const xs = items.map((_, i) => X0 + i * STEP)
  const cam = [{ at: 0, x: 150, y: 360, zoom: 1 }]
  items.forEach((_, i) => {
    cam.push({ at: (i + 0.2) / N, x: xs[i], y: 380, zoom: 1.2 }, { at: (i + 0.8) / N, x: xs[i], y: 380, zoom: 1.2 })
  })
  cam.push({ at: 1, x: xs[N - 1] + 140, y: 360, zoom: 1 })
  // the pet trots a little behind the camera
  const path = cam.map((k) => ({ at: k.at, x: k.x - 70, y: GROUND - 34 }))
  return {
    key: 'kisah', label: 'Kisah kami', span: 1.1 * N + 0.6, world: { w: W, h: H },
    cam,
    layers: [
      {
        depth: 0.3,
        node: <Svg w={W} h={H}>
          <defs><linearGradient id={`ksky-${L.key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={L.sky[0]} stopOpacity="0" /><stop offset=".6" stopColor={L.sky[0]} stopOpacity=".6" /><stop offset="1" stopColor={L.sky[1]} /></linearGradient></defs>
          {(night || dusk) && <rect x={-600} y={0} width={W + 1200} height={GROUND + 40} fill={`url(#ksky-${L.key})`} />}
          {night && Array.from({ length: Math.ceil(W / 90) }, (_, i) => { const x = 30 + i * 90, yy = 40 + ((i * 53) % 150); return <g key={i} className="st-twinkle" style={{ animationDelay: `${i * 0.27}s`, transformOrigin: `${x}px ${yy}px` }}>{i % 3 ? <circle cx={x} cy={yy} r="2" fill="#FFF3C4" /> : <SparkleG x={x} y={yy} s={12} c="#FFF3C4" />}</g> })}
        </Svg>,
      },
      {
        depth: 0.6,
        node: <Svg w={W} h={H}>
          <path d={`M-400 ${GROUND - 40}${Array.from({ length: Math.ceil((W + 800) / 300) }, (_, i) => `Q${-250 + i * 300} ${GROUND - (i % 2 ? 90 : 60)} ${-100 + i * 300} ${GROUND - 50}`).join('')}V${H + 200}H-400Z`} fill={L.leafLight} opacity={night ? 0.25 : 0.5} />
        </Svg>,
      },
      {
        depth: 1,
        node: <Svg w={W} h={H}>
          {xs.slice(0, -1).map((x, i) => <g key={i} transform={`translate(${x + STEP / 2 - 60} ${GROUND - 360}) scale(.75) translate(0 ${120})`}><Tree x={0} L={L} /></g>)}
          <path d={`M-400 ${GROUND - 8}C0 ${GROUND - 20} 400 ${GROUND - 2} 800 ${GROUND - 10}S${W} ${GROUND - 16} ${W + 400} ${GROUND - 6}V${H + 200}H-400Z`} fill={L.leaf} />
          {/* the path */}
          <path d={`M-100 ${GROUND + 34}${Array.from({ length: N + 2 }, (_, i) => `Q${i * STEP + 60} ${GROUND + (i % 2 ? 50 : 18)} ${(i + 1) * STEP - 40} ${GROUND + 34}`).join('')}`} stroke={L.stoneLight} strokeWidth="34" fill="none" strokeLinecap="round" opacity=".95" />
          <path d={`M-400 ${GROUND + 80}C0 ${GROUND + 70} 500 ${GROUND + 86} 900 ${GROUND + 76}S${W} ${GROUND + 82} ${W + 400} ${GROUND + 80}V${H + 200}H-400Z`} fill={L.leafDeep} opacity=".7" />
          {/* title sign at the start */}
          <g transform={`translate(120 ${GROUND})`}>
            <path d="M-6 0V-150M66 0V-150" stroke={L.trunk} strokeWidth="9" strokeLinecap="round" />
            <rect x={-30} y={-200} width={122} height={64} rx={12} fill={L.card} stroke={L.trunk} strokeWidth={4} />
            <text x={31} y={-158} textAnchor="middle" fill={L.ink} style={{ fontFamily: SCRIPT, fontSize: 30 }}>Kisah kami</text>
          </g>
          {/* a signpost per milestone */}
          {items.map((s, i) => {
            const label = (s.date || String(i + 1)).slice(0, 16)
            return (
              <g key={i} transform={`translate(${xs[i]} ${GROUND})`}>
                <path d="M0 0V-120" stroke={L.trunk} strokeWidth="8" strokeLinecap="round" />
                <path d="M-70 -170h130l16 24l-16 24h-130z" fill={i % 2 ? L.pink : L.goldLight} stroke={L.trunk} strokeWidth="3.4" strokeLinejoin="round" />
                <text x={-2} y={-139} textAnchor="middle" fill={L.ink} style={{ fontFamily: BODY, fontWeight: 700, fontSize: fitPx(label, 130, 17) }}>{label}</text>
                <g transform="translate(-24 -186)"><Heart c={L.pinkDeep} s={22} /></g>
                {[[-34, 10, L.pink], [30, 14, L.lilac], [46, 6, L.gold]].map(([x, yy, col], k) => <g key={k} transform={`translate(${x} ${yy})`}><path d="M0 0v-12" stroke={L.leafDeep} strokeWidth="2" /><circle cy={-14} r="4.5" fill={col as string} /></g>)}
              </g>
            )
          })}
        </Svg>,
      },
      {
        depth: 1.45,
        node: <Svg w={W} h={H}>
          {Array.from({ length: Math.ceil(W / 160) }, (_, i) => { const x = 40 + i * 160; return <path key={i} className="st-grass" style={{ animationDelay: `${i * 0.23}s`, transformOrigin: `${x}px ${H - 20}px` }} d={`M${x} ${H - 18}c-3-16 0-30 6-40M${x + 10} ${H - 18}c2-14 6-24 14-30M${x - 10} ${H - 18}c-3-10-9-16-16-20`} stroke={L.leafDeep} strokeWidth="3.4" fill="none" strokeLinecap="round" /> })}
        </Svg>,
      },
    ],
    actors: [
      ...(pet === 'none' ? [] : [{ walk: true, path, node: <Pt><Pet kind={pet} tone={0} L={L} x={0} y={0} walking /></Pt> }]),
      {
        path: cam.map((k, i) => ({ at: k.at, x: k.x + 60, y: 200 + (i % 2 ? -30 : 20), r: i % 2 ? -8 : 6 })),
        node: <div style={{ position: 'absolute', left: -16, top: -16 }}><Butterfly c={L.pink} c2={L.inkSoft} s={32} /></div>,
      },
    ],
    captions: items.map((s, i) => ({
      from: (i + 0.18) / N, to: (i + 0.82) / N, place: 'top' as const,
      node: <Card L={L}>
        {s.date && <div style={{ fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase', opacity: 0.8 }}>{s.date}</div>}
        <div style={{ fontWeight: 600, fontSize: 17, color: L.ink, margin: '2px 0 4px' }}>{s.title}</div>
        {s.text && <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.65 }}>{s.text}</p>}
      </Card>,
    })),
  }
}

// ---------- gallery: polaroids pinned to a cork board ----------
export function galleryShot(L: StoryLook, photos: string[], open: (i: number) => void): Shot | null {
  const n = Math.min(7, photos.length)
  if (!n) return null
  const W = 640, H = 900
  const SLOTS: [number, number, number][] = [[170, 210, -6], [460, 190, 5], [320, 400, -2], [150, 610, 4], [480, 590, -5], [300, 780, 3], [520, 790, -3]]
  const slots = SLOTS.slice(0, n)
  const PW = 170, PH = 200
  const cork = L.time === 'night' ? '#7E6249' : '#D8B48A'
  const cam = [{ at: 0, x: 320, y: 450, zoom: 0.9 }]
  slots.forEach(([x, y], i) => {
    const a = 0.08 + (0.82 * i) / n, b = 0.08 + (0.82 * (i + 0.7)) / n
    cam.push({ at: a + 0.25 / n, x, y, zoom: 2 }, { at: b, x, y, zoom: 2 })
  })
  cam.push({ at: 1, x: 320, y: 470, zoom: 0.92 })
  return {
    key: 'galeri', label: 'Galeri', span: 0.8 * n + 1.2, world: { w: W, h: H },
    cam,
    layers: [
      { depth: 0.8, node: <Svg w={W} h={H}><rect x={-400} y={-400} width={W + 800} height={H + 800} fill={wallFill(L)} />{Array.from({ length: 40 }, (_, i) => <path key={i} d={`M${-390 + i * 40} -400V${H + 400}`} stroke={L.grain} strokeWidth="10" opacity={L.time === 'night' ? 0.25 : 0.35} />)}</Svg> },
      {
        depth: 1,
        node: <>
          <Svg w={W} h={H}>
            <rect x={20} y={70} width={W - 40} height={H - 100} rx={14} fill={woodFill(L)} />
            <rect x={38} y={88} width={W - 76} height={H - 136} rx={6} fill={cork} />
            {Array.from({ length: 220 }, (_, i) => <circle key={i} cx={46 + ((i * 97) % (W - 92))} cy={96 + ((i * 61) % (H - 152))} r={i % 3 ? 1.2 : 2} fill="#000" opacity=".1" />)}
            <path d={`M60 120Q${W / 2} 190 ${W - 60} 120`} stroke={L.pinkDeep} strokeWidth="1.6" fill="none" />
            {Array.from({ length: 7 }, (_, i) => { const t = (i + 1) / 8, x = 60 + t * (W - 120), y = 120 + 4 * 70 * t * (1 - t) * 0.5; return <g key={i} transform={`translate(${x - 8} ${y - 2})`}><Heart c={[L.pink, L.lilac, L.gold][i % 3]} s={16} /></g> })}
          </Svg>
          {slots.map(([x, y, r], i) => (
            <button key={i} type="button" onClick={() => open(i)} aria-label={`Buka foto ${i + 1} dari ${photos.length}`} className="st-a st-pop"
              style={{ position: 'absolute', left: x - PW / 2, top: y - PH / 2, width: PW, height: PH, padding: '10px 10px 40px', border: 0, borderRadius: 4, background: '#FFFDF8', boxShadow: '0 8px 18px rgba(0,0,0,.22)', transform: `rotate(${r}deg)`, cursor: 'zoom-in', ...d(200 + i * 120) }}>
              <img src={photos[i]} alt="" loading="lazy" style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover', borderRadius: 2 }} />
              <span aria-hidden="true" style={{ position: 'absolute', left: '50%', top: -8, width: 16, height: 16, marginLeft: -8, borderRadius: '50%', background: [L.pinkDeep, L.gold, L.lilac][i % 3], boxShadow: 'inset -2px -2px 0 rgba(0,0,0,.2), 0 2px 3px rgba(0,0,0,.3)' }} />
            </button>
          ))}
        </>,
      },
      {
        depth: 1.35,
        node: <>
          <At x={0} y={20} delay={300}><Bow c={L.lilac} c2={L.inkSoft} s={64} /></At>
          <At x={570} y={30} delay={400}><Heart c={L.pinkDeep} star={L.ink} s={42} /></At>
          <At x={10} y={820} delay={500} idle="twinkle"><Sparkle c={L.gold} s={30} /></At>
          <At x={590} y={840} delay={600}><Clover c={L.leaf} s={34} /></At>
        </>,
      },
    ],
    captions: [
      { from: -0.05, to: 0.1, place: 'top', node: <Script size={46} color={L.ink}>Momen kami</Script> },
      { from: 0.9, to: 1, place: 'bottom', node: <div className="st-a st-rise" style={{ display: 'inline-block', padding: '8px 16px', borderRadius: 999, background: `${L.card}E6`, color: L.ink, fontSize: 13, fontWeight: 600 }}>Ketuk foto untuk memperbesar</div> },
    ],
  }
}
