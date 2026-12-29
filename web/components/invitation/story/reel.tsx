'use client'
/**
 * The camera script ("naskah adegan") for the opening reel of the Motion Story themes. Three shots, each a world
 * the camera travels through:
 *   1. Sky      — start tight on the gold rings, pull back to reveal the doves, names write themselves.
 *   2. Garden   — start on the tree, follow the walking cat to the arched door, the door swings open, dive through.
 *   3. Room     — land inside, look round the living room, push in on the couple's frames, the cat, pull back.
 * All positions are world units (px of the world box). Change the story by editing the keys below.
 */
import type { CSSProperties, ReactNode } from 'react'
import type { Content } from '@/lib/types'
import { longDate, primaryEvent } from '@/lib/format'
import type { Shot } from './camera'
import { Blossom, Bow, Butterfly, Clover, Pet, petOf, type PetKind, DoodleFlower, Doorway, DovesRings, Heart, RoomScene, Sparkle, SparkleG, Tree, Tulips } from './art'

/** Fit a line of SVG text into `w` units: shrink the font for long names. */
const fitPx = (text: string, w: number, max: number) => Math.min(max, (w / Math.max(1, text.length)) * 1.9)
import { STORY_SHOTS, type StoryLook } from './looks'

const d = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties
const SCRIPT = 'var(--f-yellowtail), cursive'
const fit = (text: string, base: number, chars: number) => Math.max(Math.round(base * 0.55), Math.min(base, Math.round((base * chars) / Math.max(1, text.length))))

/** Absolutely placed sticker in a world layer; pops in when its shot starts, then idles. */
const At = ({ x, y, delay = 0, idle, children }: { x: number; y: number; delay?: number; idle?: 'twinkle' | 'spin' | 'float'; children: ReactNode }) => (
  <div className="st-a st-pop" style={{ position: 'absolute', left: x, top: y, ...d(delay) }}>
    <div className={idle === 'twinkle' ? 'st-twinkle' : idle === 'spin' ? 'st-spinslow' : idle === 'float' ? 'st-float' : undefined}>{children}</div>
  </div>
)
const Svg = ({ w, h, children, style }: { w: number; h: number; children: ReactNode; style?: CSSProperties }) => (
  <svg aria-hidden="true" width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', ...style }}>{children}</svg>
)
/** An actor drawn around 0,0. */
const Pt = ({ children }: { children: ReactNode }) => <svg aria-hidden="true" width="1" height="1" style={{ position: 'absolute', overflow: 'visible' }}>{children}</svg>

const Script = ({ children, size, color, style }: { children: ReactNode; size: number; color: string; style?: CSSProperties }) => (
  <div className="st-a st-write" style={{ display: 'inline-block', fontFamily: SCRIPT, fontSize: size, lineHeight: 1.1, color, ...style }}>{children}</div>
)

function Clouds({ L, w, h }: { L: StoryLook; w: number; h: number }) {
  const fill = L.time === 'night' ? '#ffffff' : L.card
  const op = L.time === 'night' ? 0.05 : 0.8
  const cloud = (x: number, y: number, s: number, k: number) => (
    <g key={k} transform={`translate(${x} ${y}) scale(${s})`} opacity={op}>
      <path d="M0 30c0-12 10-20 22-18c4-10 14-16 26-12c8-8 24-6 30 4c12-2 22 6 22 16c0 6-4 10-10 10H8c-5 0-8-0-8 0z" fill={fill} />
    </g>
  )
  return <Svg w={w} h={h}>{[[30, 90, 1.1], [300, 60, 0.9], [180, 210, 0.7], [-20, 560, 1.2], [320, 620, 1], [600, 120, 1.3], [820, 70, 0.9]].map(([x, y, s], k) => cloud(x, y, s, k))}</Svg>
}

// ---------- shot 1 · sky with doves ----------
function skyShot(L: StoryLook, c: Content): Shot {
  const e = primaryEvent(c)
  const names = `${c.bride.nickname} & ${c.groom.nickname}`
  const W = 440, H = 760
  return {
    key: 'langit', label: 'Pembuka', span: 2.4, world: { w: W, h: H },
    cam: [
      { at: 0, x: 220, y: 382, zoom: 3.4 }, // tight on the rings
      { at: 0.4, x: 220, y: 440, zoom: 0.86 }, // pull back: doves + room for the names
      { at: 1, x: 220, y: 420, zoom: 0.95 }, // slow push
    ],
    layers: [
      { depth: 0.4, node: <><Clouds L={L} w={W} h={H} />{[[60, 150, 10], [380, 210, 8], [90, 520, 7], [350, 470, 9], [220, 120, 6]].map(([x, y, s], i) => <Svg key={i} w={W} h={H}><g className="st-twinkle" style={{ animationDelay: `${i * 0.4}s`, transformOrigin: `${x}px ${y}px` }}><SparkleG x={x} y={y} s={s * 2} c={L.goldLight} /></g></Svg>)}</> },
      { depth: 1, node: <div style={{ position: 'absolute', left: 10, top: 230, width: 420 }}><DovesRings L={L} w={420} /></div> },
      {
        depth: 1.5,
        node: <>
          <At x={24} y={96} delay={1700}><Bow c={L.pink} c2={L.pinkDeep} s={70} /></At>
          <At x={330} y={120} delay={1900} idle="float"><Butterfly c={L.pink} c2={L.inkSoft} s={36} /></At>
          <At x={372} y={168} delay={2000} idle="float"><Butterfly c={L.lilac} c2={L.inkSoft} s={26} /></At>
          <At x={200} y={150} delay={2100} idle="spin"><DoodleFlower c={L.lilac} s={30} /></At>
          <At x={24} y={482} delay={2200}><Tulips c={L.pink} c2={L.pinkDeep} leaf={L.leafDeep} s={58} /></At>
          <At x={356} y={486} delay={2300}><Blossom c={L.pink} c2={L.pinkDeep} core={L.gold} s={58} /></At>
          <At x={52} y={196} delay={2400}><Heart c={L.pink} star={L.ink} s={44} /></At>
          <At x={380} y={420} delay={2500} idle="twinkle"><Sparkle c={L.gold} s={20} /></At>
        </>,
      },
    ],
    captions: [
      { from: 0.3, to: 1, place: 'bottom', node: <>
        <Script size={fit(names, 48, 13)} color={L.ink}>{names}</Script>
        <div style={{ height: 6 }} />
        <Script size={30} color={L.ink} style={{ ...d(600) }}>akhirnya mengikat janji suci!</Script>
        {e?.date && <div className="st-a st-rise" style={{ ...d(1100), marginTop: 14, fontSize: 13, letterSpacing: '0.16em', textTransform: 'uppercase', color: L.text }}>{longDate(e.date)}</div>}
      </> },
    ],
  }
}

// ---------- shot 2 · storybook garden ----------
function gardenShot(L: StoryLook, c: Content, pet: PetKind, guest: string | null): Shot {
  const W = 1000, H = 600, GROUND = 470
  const night = L.time === 'night', dusk = L.time === 'dusk'
  const DX = 620, DY = GROUND - 250 // doorway origin
  return {
    key: 'taman', label: 'Salam pembuka', span: 3.4, world: { w: W, h: H },
    cam: [
      { at: 0, x: 150, y: 300, zoom: 1 }, // the tree, sky above
      { at: 0.12, x: 170, y: 340, zoom: 1.18 }, // settle on the cat
      { at: 0.6, x: 640, y: 360, zoom: 1.18 }, // follow it to the door
      { at: 0.68, x: 710, y: 330, zoom: 1 }, // see the whole doorway
      { at: 0.74, x: 710, y: GROUND + 4, zoom: 1.9 }, // look down: the doormat greets the guest by name
      { at: 0.78, x: 710, y: GROUND + 4, zoom: 1.9 },
      { at: 0.84, x: 710, y: 340, zoom: 1.05 }, // back up while the door opens
      { at: 1, x: DX + 90, y: DY + 150, zoom: 6.5 }, // dive through
    ],
    layers: [
      {
        depth: 0.25,
        node: <Svg w={W} h={H}>
          <defs><linearGradient id={`gsky-${L.key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={L.sky[0]} stopOpacity="0" /><stop offset=".6" stopColor={L.sky[0]} stopOpacity=".6" /><stop offset="1" stopColor={L.sky[1]} /></linearGradient></defs>
          {(night || dusk) && <rect x={-600} y={0} width={W + 1200} height={GROUND + 40} fill={`url(#gsky-${L.key})`} />}
          {!night && <circle className="st-sun" cx={dusk ? 640 : 620} cy={dusk ? 230 : 130} r={dusk ? 62 : 40} fill={L.gold} opacity={dusk ? 0.7 : 0.35} />}
          {night && <>
            <path d="M590 120a44 44 0 1 0 40 66a36 36 0 1 1-40-66z" fill="#FFF3C4" /> {/* sky layer lags the camera (depth .25): this sits above the door when the camera gets there */}
            {[[80, 60], [190, 130], [300, 40], [420, 100], [560, 50], [680, 140], [940, 60], [880, 190], [40, 200], [500, 200]].map(([x, y], i) => <g key={i} className="st-twinkle" style={{ animationDelay: `${i * 0.31}s`, transformOrigin: `${x}px ${y}px` }}>{i % 3 ? <circle cx={x} cy={y} r="2" fill="#FFF3C4" /> : <SparkleG x={x} y={y} s={14} c="#FFF3C4" />}</g>)}
          </>}
        </Svg>,
      },
      { depth: 0.4, node: <Clouds L={L} w={W} h={H} /> },
      {
        depth: 0.6,
        node: <Svg w={W} h={H}>
          <path d={`M-400 ${GROUND - 30}C-200 ${GROUND - 80} 0 ${GROUND - 60} 200 ${GROUND - 50}S600 ${GROUND - 90} 800 ${GROUND - 60}S1200 ${GROUND - 70} 1400 ${GROUND - 40}V${H + 200}H-400Z`} fill={L.leafLight} opacity={night ? 0.25 : 0.5} />
          {[[260, GROUND - 58, 26], [300, GROUND - 52, 18], [900, GROUND - 66, 28], [940, GROUND - 58, 20], [480, GROUND - 70, 16]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={L.leaf} opacity={night ? 0.5 : 0.6} />)}
        </Svg>,
      },
      {
        depth: 1,
        node: <Svg w={W} h={H}>
          <g transform={`translate(0 ${GROUND - 360})`}><Tree x={60} L={L} /></g>
          <g transform={`translate(${DX} ${DY})`}><Doorway L={L} open /></g>
          {/* stepping stones to the door */}
          {[[420, 6], [500, 10], [580, 14]].map(([x, y], i) => <ellipse key={i} cx={x} cy={GROUND + y} rx={22} ry={6} fill={L.stoneLight} opacity=".9" />)}
          <path d={`M-200 ${GROUND - 8}C0 ${GROUND - 22} 200 ${GROUND - 4} 400 ${GROUND - 10}S800 ${GROUND - 18} 1200 ${GROUND - 6}V${H + 100}H-200Z`} fill={L.leaf} />
          <path d={`M-200 ${GROUND + 30}C100 ${GROUND + 18} 400 ${GROUND + 34} 700 ${GROUND + 24}S1100 ${GROUND + 30} 1200 ${GROUND + 28}V${H + 100}H-200Z`} fill={L.leafDeep} opacity=".7" />
          {[[340, GROUND + 4, L.pink], [380, GROUND + 12, L.lilac], [860, GROUND + 6, L.pink], [940, GROUND + 14, L.gold], [120, GROUND + 10, L.lilac]].map(([x, y, col], i) => <g key={i} transform={`translate(${x} ${y})`}><path d="M0 0v-14" stroke={L.leafDeep} strokeWidth="2" /><circle cy={-16} r="5" fill={col as string} /><circle cy={-16} r="2" fill={L.gold} /></g>)}
          {/* doormat with the guest's name */}
          <g transform={`translate(${DX + 90} ${GROUND + 22})`}>
            <rect x={-58} y={-10} width={116} height={30} rx={7} fill={L.pink} stroke={L.pinkDeep} strokeWidth={2.4} />
            <rect x={-52} y={-5} width={104} height={20} rx={4} fill="none" stroke={L.card} strokeWidth={1} strokeDasharray="3 2" opacity={0.8} />
            <text x={0} y={guest ? -0.5 : 8} textAnchor="middle" fill={L.ink} style={{ fontFamily: 'var(--f-yellowtail), cursive', fontSize: guest ? 9 : 13 }}>Selamat datang{guest ? ',' : ''}</text>
            {guest && <text x={0} y={11} textAnchor="middle" fill={L.ink} style={{ fontFamily: 'var(--f-mali), sans-serif', fontWeight: 600, fontSize: fitPx(guest, 98, 8.5) }}>{guest}</text>}
          </g>
          <g className="st-a st-pop" style={{ ...d(900), transformOrigin: `880px ${GROUND}px` }}><Pet kind={pet} tone={1} L={L} x={880} y={GROUND - 34} /></g>
        </Svg>,
      },
      {
        depth: 1.45,
        node: <Svg w={W} h={H}>
          {[40, 200, 330, 520, 700, 860, 980].map((x, i) => <path key={x} className="st-grass" style={{ animationDelay: `${i * 0.23}s`, transformOrigin: `${x}px ${H - 20}px` }} d={`M${x} ${H - 18}c-3-16 0-30 6-40M${x + 10} ${H - 18}c2-14 6-24 14-30M${x - 10} ${H - 18}c-3-10-9-16-16-20`} stroke={L.leafDeep} strokeWidth="3.4" fill="none" strokeLinecap="round" />)}
        </Svg>,
      },
    ],
    tweens: [
      // the door leaf swings open on its hinge, then warm light spills out
      {
        from: 0.8, to: 0.92,
        node: <div style={{ position: 'absolute', left: DX + 24, top: DY + 32, width: 132, height: 218, transformOrigin: '0 50%' }}>
          <svg aria-hidden="true" width="132" height="218" viewBox="24 32 132 218" style={{ display: 'block', overflow: 'visible' }}>
            <path d="M24 250V116C24 66 54 32 90 32S156 66 156 116V250Z" fill={L.door} />
            <path d="M24 250V116C24 66 54 32 90 32S156 66 156 116V250" fill="none" stroke={L.goldDeep} strokeWidth="5" />
            {[50, 72, 94, 116, 138].map((x) => <path key={x} d={`M${x} ${x < 60 || x > 130 ? 80 : 40}V250`} stroke={L.doorDeep} strokeWidth="2" opacity=".6" />)}
            <path d="M30 120h120M30 210h120" stroke={L.doorDeep} strokeWidth="5" strokeLinecap="round" />
            <circle cx="132" cy="170" r="6" fill="none" stroke={L.goldDeep} strokeWidth="3" />
            {night && <rect x="80" y="70" width="20" height="26" rx="4" fill="#FFE59A" stroke={L.goldDeep} strokeWidth="2" />}
          </svg>
        </div>,
        apply: (el, t) => {
          el.style.transform = `perspective(520px) rotateY(${-t * 96}deg)`
          el.style.filter = `brightness(${1 - t * 0.35})`
        },
      },
    ],
    actors: [
      ...(pet === 'none' ? [] : [{
        walk: true,
        path: [{ at: 0, x: 110, y: GROUND - 34 }, { at: 0.12, x: 150, y: GROUND - 34 }, { at: 0.6, x: 640, y: GROUND - 34 }, { at: 0.68, x: 660, y: GROUND - 34 }, { at: 0.92, x: 712, y: GROUND - 34, s: 0.9 }],
        node: <Pt><Pet kind={pet} tone={0} L={L} x={0} y={0} walking /></Pt>,
      }]),
      {
        path: [{ at: 0, x: 230, y: 230 }, { at: 0.25, x: 380, y: 170, r: -8 }, { at: 0.5, x: 560, y: 250, r: 6 }, { at: 0.75, x: 680, y: 210, r: -4 }, { at: 1, x: 712, y: 330 }],
        node: <div style={{ position: 'absolute', left: -18, top: -18 }}><Butterfly c={L.pink} c2={L.inkSoft} s={36} /></div>,
      },
    ],
    captions: [
      { from: 0.03, to: 0.42, place: 'top', node: <p className="st-a st-rise" style={{ margin: '0 auto', maxWidth: 320, padding: '14px 18px', borderRadius: 18, background: `${L.card}D9`, fontSize: 15, lineHeight: 1.75, color: L.text }}>{c.opening || 'Dengan memohon rahmat Tuhan Yang Maha Esa, kami bermaksud menyelenggarakan pernikahan kami.'}</p> },
      { from: 0.82, to: 0.95, place: 'top', node: <Script size={34} color={L.ink}>Mari, masuk&hellip;</Script> },
    ],
  }
}

// ---------- shot 3 · the living room ----------
function roomShot(L: StoryLook, c: Content, pet: PetKind, guest: string | null): Shot {
  const W = 520, H = 820, FLOOR = 600
  const night = L.time === 'night'
  const RX = 65, RY = 290 // where the 390×330 room drawing sits
  const ENV_X = RX + 128, ENV_Y = RY + 306 // the envelope on the rug
  const to = guest || 'Tamu Undangan'
  return {
    key: 'rumah', label: 'Rumah kecil kami', span: 3.6, world: { w: W, h: H },
    cam: [
      { at: 0, x: 260, y: 470, zoom: 2.4 }, // just stepped in
      { at: 0.2, x: 260, y: 430, zoom: 1 }, // look round the room
      { at: 0.36, x: RX + 181, y: RY + 92, zoom: 2.7 }, // push in on the couple's frames
      { at: 0.5, x: RX + 181, y: RY + 92, zoom: 2.7 },
      ...(pet === 'none' ? [] : [{ at: 0.64, x: RX + 205, y: RY + 180, zoom: 2.1 }]), // the pet napping on the sofa
      { at: 0.78, x: ENV_X, y: ENV_Y, zoom: 3 }, // an envelope on the rug, addressed to the guest
      { at: 0.84, x: ENV_X, y: ENV_Y, zoom: 3 },
      { at: 1, x: 260, y: 430, zoom: 1 }, // pull back
    ],
    layers: [
      {
        depth: 0.85,
        node: <Svg w={W} h={H}>
          <rect x={-300} y={-200} width={W + 600} height={FLOOR + 200} fill={night ? '#26305A' : L.card} />
          {Array.from({ length: 26 }, (_, i) => <path key={i} d={`M${-260 + i * 40} -200V${FLOOR}`} stroke={L.grain} strokeWidth="10" opacity={night ? 0.25 : 0.35} />)}
          <path d={`M-300 ${RY - 20}H${W + 300}`} stroke={L.goldDeep} strokeWidth="4" opacity=".5" />
          {/* window */}
          <g transform="translate(330 120)">
            <rect x="0" y="0" width="140" height="150" rx="70" fill={night ? '#141B38' : '#DDEFF5'} stroke={L.goldDeep} strokeWidth="6" />
            {night ? <><path d="M88 36a20 20 0 1 0 18 30a16 16 0 1 1-18-30z" fill="#FFF3C4" /><circle cx="40" cy="60" r="2" fill="#FFF3C4" /><circle cx="60" cy="100" r="1.6" fill="#FFF3C4" /></> : <><circle cx="96" cy="56" r="16" fill={L.gold} opacity=".7" /><path d="M20 110c0-8 8-12 14-10c4-8 16-8 20 0c8-2 14 4 14 10z" fill="#fff" /></>}
            <path d="M70 0V150M0 80H140" stroke={L.goldDeep} strokeWidth="4" />
          </g>
          <path d={`M300 110c20 40 10 120 -6 170M500 110c-20 40 -10 120 6 170`} stroke={L.pink} strokeWidth="20" fill="none" strokeLinecap="round" opacity=".8" />
          <rect x={-300} y={FLOOR} width={W + 600} height={H - FLOOR + 300} fill={night ? '#3A3360' : L.stoneLight} />
          {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M-300 ${FLOOR + 24 + i * 26}H${W + 300}`} stroke={L.stoneDeep} strokeWidth="2" opacity=".25" />)}
          <rect x={-300} y={FLOOR - 8} width={W + 600} height={12} fill={L.goldDeep} opacity=".6" />
        </Svg>,
      },
      {
        depth: 1,
        node: <>
          <div style={{ position: 'absolute', left: RX, top: RY, width: 390 }}><RoomScene L={L} bride={c.bride_photo} groom={c.groom_photo} pet={pet} /></div>
          <svg aria-hidden="true" width="1" height="1" style={{ position: 'absolute', left: ENV_X, top: ENV_Y, overflow: 'visible' }}>
            <g className="st-a st-drop" style={d(1400)} transform="rotate(-7)">
              <ellipse cx="2" cy="18" rx="30" ry="4" fill="#000" opacity=".12" />
              <rect x="-30" y="-19" width="60" height="38" rx="3" fill={L.envelope} stroke={L.pinkDeep} strokeWidth="1.4" />
              <path d="M-30-19L0 2L30-19" fill="none" stroke={L.pinkDeep} strokeWidth="1.2" />
              <circle cx="0" cy="2" r="5" fill={L.pinkDeep} /><path d="M0 5c-3-2-4-3-3-4.6c.6-1 2-.8 3 .4c1-1.2 2.4-1.4 3-.4c1 1.6 0 2.6-3 4.6z" fill="#fff" />
              <text x="0" y="10.5" textAnchor="middle" fill={L.ink} style={{ fontFamily: 'var(--f-mali), sans-serif', fontSize: 3.6 }}>Untuk</text>
              <text x="0" y="15.5" textAnchor="middle" fill={L.ink} style={{ fontFamily: 'var(--f-mali), sans-serif', fontWeight: 600, fontSize: fitPx(to, 54, 4.6) }}>{to}</text>
            </g>
          </svg>
          <div aria-hidden="true" style={{ position: 'absolute', left: RX + 181, top: RY + 30 }}>
            {[0, 1, 2].map((k) => <div key={k} className="st-heartup" style={{ position: 'absolute', left: (k - 1) * 20, animationDelay: `${1 + k * 0.9}s` }}><Heart c={L.pinkDeep} s={14 + k * 4} /></div>)}
          </div>
        </>,
      },
      {
        depth: 1.4,
        node: <>
          <Svg w={W} h={H}>
            <path d="M-40 60Q260 150 560 60" stroke={L.goldDeep} strokeWidth="2" fill="none" />
            {Array.from({ length: 11 }, (_, i) => {
              const x = -10 + i * 50, y = 60 + Math.sin((i / 10) * Math.PI) * 44
              return <path key={i} className="st-sway" style={{ transformOrigin: `${x}px ${y}px`, animationDelay: `${i * 0.2}s` }} d={`M${x - 14} ${y}h28l-14 30z`} fill={[L.pink, L.lilac, L.gold][i % 3]} />
            })}
          </Svg>
          <At x={-6} y={640} delay={600}><Tulips c={L.pink} c2={L.pinkDeep} leaf={L.leafDeep} s={84} /></At>
          <At x={440} y={680} delay={800}><Clover c={L.leaf} s={40} /></At>
          <At x={60} y={180} delay={900} idle="twinkle"><Sparkle c={L.gold} s={20} /></At>
        </>,
      },
    ],
    captions: [
      { from: 0.36, to: 0.62, place: 'top', node: <Script size={40} color={L.ink}>Rumah kecil kami</Script> },
      { from: 0.76, to: 0.88, place: 'top', node: <Script size={30} color={L.ink}>Ada titipan untukmu&hellip;</Script> },
      ...(c.quote ? [{ from: 0.9, to: 1, place: 'bottom' as const, node: <div className="st-a st-rise" style={{ margin: '0 auto', maxWidth: 330, padding: '16px 18px', borderRadius: 18, background: `${L.card}E6`, border: `1.5px dashed ${L.pinkDeep}66`, fontSize: 14, lineHeight: 1.75, color: L.text }}>{c.quote}</div> }] : []),
    ],
  }
}

/** The opening reel for this invitation: the couple's chosen shots in their order (default: all), their animals,
 *  and the guest's name written into the world. */
export function openingReel(L: StoryLook, c: Content, guest: string | null): Shot[] {
  const pet = petOf(c.story_pet)
  const all: Record<string, Shot> = { langit: skyShot(L, c), taman: gardenShot(L, c, pet, guest), rumah: roomShot(L, c, pet, guest) }
  const pick = (c.story_scenes || []).filter((k) => all[k])
  return (pick.length ? pick : STORY_SHOTS.map((s) => s.key)).map((k) => all[k])
}
