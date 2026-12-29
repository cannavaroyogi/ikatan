'use client'
/**
 * Motion Story artwork (themes 31–33). Original vector drawings after the business team's motion reference
 * (Template_invitation_motions.mp4): cream paper, brush-script names, doodle stickers, line-art doves with gold
 * rings, a watercolour-ish storybook garden and a cosy living room. Nothing is traced from the video; every
 * shape is drawn here so it recolours per theme and stays crisp at any size.
 *
 * Animated parts carry `st-*` classes (app/globals.css → "Motion Story"); they only run once their scene is in view.
 */
import type { CSSProperties, ReactNode } from 'react'
import type { StoryLook } from './looks'

type P = { s?: number; style?: CSSProperties; className?: string }
const d = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties

// ---------- doodle stickers ----------
export function Sparkle({ c, s = 22, style, className }: P & { c: string }) {
  return <svg aria-hidden="true" className={className} style={style} width={s} height={s} viewBox="0 0 24 24"><path d="M12 0c.9 6.4 4.6 10.6 12 12c-7.4 1.4-11.1 5.6-12 12c-.9-6.4-4.6-10.6-12-12c7.4-1.4 11.1-5.6 12-12z" fill={c} /></svg>
}

/** Sparkle for use inside another <svg>, centred on (x, y). */
export function SparkleG({ x, y, s, c }: { x: number; y: number; s: number; c: string }) {
  const k = s / 24
  return <path transform={`translate(${x - s / 2} ${y - s / 2}) scale(${k})`} d="M12 0c.9 6.4 4.6 10.6 12 12c-7.4 1.4-11.1 5.6-12 12c-.9-6.4-4.6-10.6-12-12c7.4-1.4 11.1-5.6 12-12z" fill={c} />
}

export function Bow({ c, c2, s = 70, style, className }: P & { c: string; c2: string }) {
  return (
    <svg aria-hidden="true" className={className} style={style} width={s} height={s} viewBox="0 0 80 80" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M40 30c-8-14-26-20-30-10c-4 9 12 16 30 10z" fill={c} stroke={c2} strokeWidth="2" />
      <path d="M40 30c8-14 26-20 30-10c4 9-12 16-30 10z" fill={c} stroke={c2} strokeWidth="2" />
      <path d="M37 32c-4 12-12 26-20 38M43 32c4 12 10 26 18 38" stroke={c2} strokeWidth="3.4" />
      <path d="M37 32c-4 12-12 26-20 38M43 32c4 12 10 26 18 38" stroke={c} strokeWidth="1.6" />
      <ellipse cx="40" cy="30" rx="5" ry="6" fill={c2} />
      <path d="M17 22c4-3 9-3 13 0M63 22c-4-3-9-3-13 0" stroke="#fff" strokeOpacity=".55" strokeWidth="1.6" />
    </svg>
  )
}

/** Butterfly whose wings flap (two halves scale on X around the body). */
export function Butterfly({ c, c2, s = 44, style, className }: P & { c: string; c2: string }) {
  const wing = <><path d="M22 20C14 6 2 6 3 14c1 6 9 9 19 8z" fill={c} stroke={c2} strokeWidth="1.2" /><path d="M22 22C14 26 6 34 10 37c4 3 10-4 12-13z" fill={c} stroke={c2} strokeWidth="1.2" opacity=".85" /></>
  return (
    <svg aria-hidden="true" className={className} style={style} width={s} height={s} viewBox="0 0 44 44">
      <g className="st-wing" style={{ transformOrigin: '22px 22px' }}>{wing}</g>
      <g className="st-wing st-wing-r" style={{ transformOrigin: '22px 22px' }} transform="matrix(-1 0 0 1 44 0)">{wing}</g>
      <path d="M22 12v22" stroke={c2} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M22 12c-1-4-3-6-5-7M22 12c1-4 3-6 5-7" stroke={c2} strokeWidth="1" fill="none" strokeLinecap="round" />
    </svg>
  )
}

/** Five-petal blossom (filled, watercolour-ish with a lighter inner wash). */
export function Blossom({ c, c2, core, s = 46, style, className }: P & { c: string; c2: string; core: string }) {
  const petals = [0, 72, 144, 216, 288]
  return (
    <svg aria-hidden="true" className={className} style={style} width={s} height={s} viewBox="0 0 50 50">
      {petals.map((r) => <ellipse key={r} cx="25" cy="13" rx="9" ry="12" fill={c} stroke={c2} strokeWidth=".8" strokeOpacity=".5" transform={`rotate(${r} 25 25)`} />)}
      {petals.map((r) => <ellipse key={'i' + r} cx="25" cy="15" rx="4" ry="6" fill="#fff" opacity=".35" transform={`rotate(${r} 25 25)`} />)}
      <circle cx="25" cy="25" r="5" fill={core} />
      {[0, 60, 120, 180, 240, 300].map((r) => <circle key={'d' + r} cx="25" cy="19" r="1.2" fill={c2} transform={`rotate(${r} 25 25)`} />)}
    </svg>
  )
}

/** Outline doodle flower (lilac line art in the reference). */
export function DoodleFlower({ c, s = 30, style, className }: P & { c: string }) {
  return (
    <svg aria-hidden="true" className={className} style={style} width={s} height={s} viewBox="0 0 32 32" fill="none" stroke={c} strokeWidth="1.8" strokeLinejoin="round">
      {[0, 72, 144, 216, 288].map((r) => <path key={r} d="M16 15c-4-3-4-10 0-12c4 2 4 9 0 12z" transform={`rotate(${r} 16 16)`} />)}
      <circle cx="16" cy="16" r="2.6" />
    </svg>
  )
}

export function Tulips({ c, c2, leaf, s = 56, style, className }: P & { c: string; c2: string; leaf: string }) {
  const tulip = (x: number, y: number, r: number) => (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <path d="M0 0c-6-2-8-10-6-16l3 4l3-6l3 6l3-4c2 6 0 14-6 16z" fill={c} stroke={c2} strokeWidth=".9" />
      <path d="M0-2c-2-3-2-7 0-11" stroke="#fff" strokeOpacity=".45" strokeWidth="1.2" fill="none" />
    </g>
  )
  return (
    <svg aria-hidden="true" className={className} style={style} width={s} height={s * 1.2} viewBox="0 0 50 60" fill="none">
      <path d="M25 58C24 44 18 34 14 24M25 58c0-14 2-24 4-34M25 58c2-12 8-20 14-26" stroke={leaf} strokeWidth="2" strokeLinecap="round" />
      <path d="M24 50c-8-6-14-6-18-2c6 2 12 4 18 2zM26 46c6-8 12-10 18-8c-4 5-10 8-18 8z" fill={leaf} opacity=".9" />
      {tulip(14, 24, -14)}{tulip(29, 22, 4)}{tulip(39, 30, 22)}
    </svg>
  )
}

export function Heart({ c, star, s = 40, style, className }: P & { c: string; star?: string }) {
  return (
    <svg aria-hidden="true" className={className} style={style} width={s} height={s} viewBox="0 0 40 40">
      <path d="M20 35C8 27 2 20 3 12.5C4 6 11 3 16 7.5c2 1.8 3 3.4 4 5c1-1.6 2-3.2 4-5C29 3 36 6 37 12.5C38 20 32 27 20 35z" fill={c} />
      <path d="M9 11c1-3 4-4 6-3" stroke="#fff" strokeOpacity=".6" strokeWidth="2" strokeLinecap="round" fill="none" />
      {star && <path d="M20 12l1.6 5.4L27 18l-4.4 3.2L24 27l-4-3.4L16 27l1.4-5.8L13 18l5.4-.6z" fill={star} />}
    </svg>
  )
}

export function Clover({ c, s = 28, style, className }: P & { c: string }) {
  return (
    <svg aria-hidden="true" className={className} style={style} width={s} height={s} viewBox="0 0 30 30">
      {[0, 90, 180, 270].map((r) => <path key={r} d="M15 14c-6-2-8-9-3-10c2-.5 3 1 3 3c0-2 1-3.5 3-3c5 1 3 8-3 10z" fill={c} transform={`rotate(${r} 15 15)`} />)}
      <path d="M15 15c2 5 4 9 8 13" stroke={c} strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  )
}

/** Thin ribbon curl drawn across a corner (reference: lilac ribbon on the gift scene). */
export function Ribbon({ c, w = 150, style, className }: { c: string; w?: number; style?: CSSProperties; className?: string }) {
  return (
    <svg aria-hidden="true" className={className} style={style} width={w} height={w * 0.8} viewBox="0 0 150 120" fill="none" stroke={c} strokeWidth="2.2" strokeLinecap="round">
      <path className="st-a st-draw" style={d(200)} pathLength={1} d="M4 10c20 10 38-6 58 2c18 7 30-8 48 0c14 6 10 18 22 22c8 3 12 10 6 20c-6 10 2 20-6 30c-5 6 2 14-4 30" />
      <path className="st-a st-draw" style={d(500)} pathLength={1} d="M110 12c6-8 16-8 18 0c2 7-8 10-14 6c-4-2-6-4-4-6z" />
    </svg>
  )
}

// ---------- doves & rings (line art that draws itself) ----------
const DOVE = {
  head: 'M208 77C200 70 194 60 184 59C174 58 168 64 166 72',
  back: 'M166 72C150 80 120 86 96 92C82 95 70 98 60 102',
  belly: 'M62 112C80 124 112 130 140 122C160 116 174 102 180 90C186 86 194 84 198 82L208 77',
  wing: 'M150 82C146 60 132 36 104 16C110 30 112 40 110 46C102 36 92 30 80 26C88 38 92 48 92 56C84 50 74 46 62 46C76 58 90 70 106 84',
  wing2: 'M140 80C132 64 120 50 106 40',
  tail: 'M60 102C46 100 30 96 14 98C26 104 34 108 40 110C28 114 18 122 12 132C30 128 46 120 62 112',
  tail2: 'M56 106C44 108 32 112 24 118',
}
/** One plump dove (facing right) holding a ribbon in its beak; its outline draws itself. viewBox 0 0 220 170. */
function Dove({ ink, ribbon, fill, delay = 0 }: { ink: string; ribbon: string; fill: string; delay?: number }) {
  const sw = { stroke: ink, strokeWidth: 3.4, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  return (
    <g>
      <path className="st-a st-fade" style={d(delay + 900)} d="M208 77C200 70 194 60 184 59C174 58 168 64 166 72C150 80 120 86 96 92C82 95 70 98 60 102L62 112C80 124 112 130 140 122C160 116 174 102 180 90C186 86 194 84 198 82Z" fill={fill} opacity=".9" />
      <path className="st-a st-draw" style={d(delay)} pathLength={1} d={DOVE.head} {...sw} />
      <path className="st-a st-draw" style={d(delay + 120)} pathLength={1} d={DOVE.back} {...sw} />
      <path className="st-a st-draw" style={d(delay + 60)} pathLength={1} d={DOVE.belly} {...sw} />
      <path className="st-a st-fade" style={d(delay + 900)} d={`${DOVE.wing}C120 92 140 88 150 82Z`} fill={fill} />
      <path className="st-a st-draw" style={d(delay + 300)} pathLength={1} d={DOVE.wing} {...sw} />
      <path className="st-a st-draw" style={d(delay + 520)} pathLength={1} d={DOVE.wing2} {...sw} strokeWidth={2.2} />
      <path className="st-a st-draw" style={d(delay + 380)} pathLength={1} d={DOVE.tail} {...sw} />
      <path className="st-a st-draw" style={d(delay + 560)} pathLength={1} d={DOVE.tail2} {...sw} strokeWidth={2.2} />
      <circle className="st-a st-fade" style={d(delay + 700)} cx="184" cy="69" r="2.8" fill={ink} />
      <path className="st-a st-draw" style={d(delay + 650)} pathLength={1} d="M206 80C210 98 212 118 214 138M206 80c-6 18-14 32-24 44" stroke={ribbon} strokeWidth="2.6" fill="none" strokeLinecap="round" />
    </g>
  )
}

/** Two doves facing each other, ribbons meeting at a pair of gold rings that glint. */
export function DovesRings({ L, w = 330, style }: { L: StoryLook; w?: number; style?: CSSProperties }) {
  return (
    <svg aria-hidden="true" width="100%" viewBox="0 0 440 230" style={{ display: 'block', maxWidth: w, height: 'auto', overflow: 'visible', ...style }}>
      <g className="st-bob">
        <Dove ink={L.ink} ribbon={L.inkSoft} fill={L.card} delay={0} />
        <g transform="matrix(-1 0 0 1 440 0)"><Dove ink={L.ink} ribbon={L.inkSoft} fill={L.card} delay={180} /></g>
      </g>
      <g className="st-a st-pop" style={{ ...d(1150), transformOrigin: '220px 150px' }}>
        <g className="st-ringswing" style={{ transformOrigin: '220px 120px' }}>
          <ellipse cx="208" cy="152" rx="15" ry="17" fill="none" stroke={L.goldDeep} strokeWidth="6" />
          <ellipse cx="208" cy="152" rx="15" ry="17" fill="none" stroke={L.gold} strokeWidth="3.4" />
          <ellipse cx="232" cy="152" rx="15" ry="17" fill="none" stroke={L.goldDeep} strokeWidth="6" />
          <ellipse cx="232" cy="152" rx="15" ry="17" fill="none" stroke={L.gold} strokeWidth="3.4" />
          <path d="M200 140c3-3 7-4 10-3" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" opacity=".8" />
          <g className="st-glint" style={{ transformOrigin: '242px 136px' }}><SparkleG x={242} y={136} s={14} c="#FFF6D6" /></g>
        </g>
      </g>
    </svg>
  )
}

/** Diamond ring doodle (closing). */
export function RingDoodle({ L, s = 54 }: { L: StoryLook; s?: number }) {
  return (
    <svg aria-hidden="true" width={s} height={s} viewBox="0 0 54 54" fill="none" stroke={L.lilac} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path className="st-a st-draw" style={d(300)} pathLength={1} d="M27 20c-11 0-18 7-18 16s8 15 18 15s18-6 18-15s-7-16-18-16z" />
      <path className="st-a st-draw" style={d(600)} pathLength={1} d="M27 26c-6 0-11 4-11 10s5 9 11 9s11-3 11-9s-5-10-11-10z" />
      <path className="st-a st-draw" style={d(800)} pathLength={1} d="M20 10h14l4 5l-11 7l-11-7z M16 15h22M24 10l-1 5l4 7l4-7l-1-5" />
      <g className="st-twinkle" style={{ transformOrigin: '44px 8px' }}><path d="M44 2v12M38 8h12" /></g>
    </svg>
  )
}

// ---------- storybook garden (tree, arched door, two cats) ----------
export function Cat({ fur, stripe, belly, x, y, flip, walking, eye }: { fur: string; stripe: string; belly: string; x: number; y: number; flip?: boolean; walking?: boolean; eye: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`}>
      <g className={walking ? 'st-catwalk' : ''}>
        <ellipse cx="0" cy="34" rx="26" ry="4" fill="#000" opacity=".12" />
        <path className="st-tail" style={{ transformOrigin: '-20px 14px' }} d="M-20 14C-34 10-38-6-30-16" stroke={fur} strokeWidth="6" fill="none" strokeLinecap="round" />
        {walking ? <>
          <rect className="st-leg" x="-18" y="16" width="6" height="18" rx="3" fill={fur} style={{ transformOrigin: '-15px 16px' }} />
          <rect className="st-leg st-leg-b" x="-8" y="16" width="6" height="18" rx="3" fill={stripe} style={{ transformOrigin: '-5px 16px' }} />
          <rect className="st-leg st-leg-b" x="6" y="16" width="6" height="18" rx="3" fill={fur} style={{ transformOrigin: '9px 16px' }} />
          <rect className="st-leg" x="14" y="16" width="6" height="18" rx="3" fill={stripe} style={{ transformOrigin: '17px 16px' }} />
          <ellipse cx="0" cy="12" rx="24" ry="12" fill={fur} />
          <path d="M-12 2v14M-4 1v15M4 1v15" stroke={stripe} strokeWidth="3" strokeLinecap="round" />
        </> : <>
          <path d="M-14 34c-4-16 0-30 14-32c14 2 18 16 14 32z" fill={fur} />
          <path d="M-6 34c-2-10 0-18 6-20c6 2 8 10 6 20z" fill={belly} />
          <path d="M-12 14c4 1 8 1 10-1M8 18c3 0 6-1 7-3" stroke={stripe} strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <ellipse cx="-6" cy="34" rx="5" ry="3" fill={fur} /><ellipse cx="6" cy="34" rx="5" ry="3" fill={fur} />
        </>}
        <g transform={walking ? 'translate(22 -4)' : 'translate(0 -6)'}>
          <path d="M-13-6l-1-13l9 7zM13-6l1-13l-9 7z" fill={fur} />
          <path d="M-11-8l-.5-7l5 4zM11-8l.5-7l-5 4z" fill={belly} opacity=".8" />
          <ellipse cx="0" cy="0" rx="14" ry="12" fill={fur} />
          <path d="M-4-11v5M0-12v5M4-11v5" stroke={stripe} strokeWidth="2" strokeLinecap="round" />
          <g className="st-blink" style={{ transformOrigin: '0 -1px' }}><circle cx="-5" cy="-1" r="2.1" fill={eye} /><circle cx="5" cy="-1" r="2.1" fill={eye} /></g>
          <path d="M-1.5 3.5h3L0 5.5z" fill="#E58A9A" />
          <path d="M0 5.5c-1 2-3 2-4 1M0 5.5c1 2 3 2 4 1" stroke={eye} strokeWidth=".9" fill="none" strokeLinecap="round" />
          <path d="M-8 4l-8-1M-8 6l-7 2M8 4l8-1M8 6l7 2" stroke={eye} strokeWidth=".6" opacity=".5" />
        </g>
      </g>
    </g>
  )
}

/** Floppy-eared pup, same frame as Cat (feet at y+34; walking faces right, head at +22). */
function Dog({ fur, patch, belly, x, y, flip, walking, eye }: { fur: string; patch: string; belly: string; x: number; y: number; flip?: boolean; walking?: boolean; eye: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`}>
      <g className={walking ? 'st-catwalk' : ''}>
        <ellipse cx="0" cy="34" rx="28" ry="4" fill="#000" opacity=".12" />
        {walking ? <>
          <path className="st-wag" style={{ transformOrigin: '-22px 8px' }} d="M-22 8C-32 2-34-8-30-14" stroke={fur} strokeWidth="6" fill="none" strokeLinecap="round" />
          <rect className="st-leg" x="-19" y="16" width="7" height="18" rx="3.5" fill={fur} style={{ transformOrigin: '-15px 16px' }} />
          <rect className="st-leg st-leg-b" x="-9" y="16" width="7" height="18" rx="3.5" fill={patch} style={{ transformOrigin: '-5px 16px' }} />
          <rect className="st-leg st-leg-b" x="6" y="16" width="7" height="18" rx="3.5" fill={fur} style={{ transformOrigin: '9px 16px' }} />
          <rect className="st-leg" x="14" y="16" width="7" height="18" rx="3.5" fill={patch} style={{ transformOrigin: '17px 16px' }} />
          <ellipse cx="0" cy="12" rx="26" ry="13" fill={fur} />
          <ellipse cx="-8" cy="7" rx="10" ry="6" fill={patch} />
          <ellipse cx="10" cy="19" rx="11" ry="5" fill={belly} opacity=".8" />
          <g transform="translate(24 -6)">
            <path d="M-11-6c-7 2-9 13-4 19c5-2 7-9 5-17z" fill={patch} />
            <ellipse cx="0" cy="0" rx="13" ry="12" fill={fur} />
            <ellipse cx="9" cy="5" rx="8" ry="6" fill={belly} />
            <circle cx="16" cy="3" r="2.8" fill={eye} />
            <g className="st-blink" style={{ transformOrigin: '3px -3px' }}><circle cx="3" cy="-3" r="2.1" fill={eye} /></g>
            <path d="M-3-10c-8 0-12 10-8 19c5-1 9-9 8-19z" fill={patch} />
            <path d="M11 10c0 4 4 5 5 1" fill="#E58A9A" />
          </g>
        </> : <>
          <path className="st-wag" style={{ transformOrigin: '14px 30px' }} d="M14 30c10 0 16-8 16-16" stroke={fur} strokeWidth="5.5" fill="none" strokeLinecap="round" />
          <path d="M-15 34c-4-17 0-30 15-32c15 2 19 15 15 32z" fill={fur} />
          <path d="M-7 34c-2-11 0-19 7-21c7 2 9 10 7 21z" fill={belly} />
          <ellipse cx="-7" cy="34" rx="5.5" ry="3" fill={fur} /><ellipse cx="7" cy="34" rx="5.5" ry="3" fill={fur} />
          <g transform="translate(0 -8)">
            <ellipse cx="0" cy="0" rx="14" ry="12.5" fill={fur} />
            <path d="M-12-6c-7 1-9 12-5 18c5-1 8-8 7-17zM12-6c7 1 9 12 5 18c-5-1-8-8-7-17z" fill={patch} />
            <ellipse cx="0" cy="5" rx="7.5" ry="5.5" fill={belly} />
            <g className="st-blink" style={{ transformOrigin: '0 -2px' }}><circle cx="-5" cy="-2" r="2.1" fill={eye} /><circle cx="5" cy="-2" r="2.1" fill={eye} /></g>
            <ellipse cx="0" cy="2.5" rx="2.6" ry="2" fill={eye} />
            <path d="M0 4.5v2.5M0 7c-1 2-3 2-4 1M0 7c1 2 3 2 4 1" stroke={eye} strokeWidth=".9" fill="none" strokeLinecap="round" />
          </g>
        </>}
      </g>
    </g>
  )
}

/** Bunny, same frame as Cat. Walking = hopping (body bounces while the guest scrolls). */
function Rabbit({ fur, patch, belly, x, y, flip, walking, eye }: { fur: string; patch: string; belly: string; x: number; y: number; flip?: boolean; walking?: boolean; eye: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`}>
      <ellipse cx="0" cy="34" rx="22" ry="3.5" fill="#000" opacity=".12" />
      <g className={walking ? 'st-hop' : ''}>
        {walking ? <>
          <circle cx="-20" cy="16" r="6" fill={belly} />
          <ellipse cx="-6" cy="28" rx="13" ry="6" fill={patch} />
          <ellipse cx="0" cy="18" rx="20" ry="14" fill={fur} />
          <ellipse cx="14" cy="31" rx="5" ry="3" fill={fur} />
          <g transform="translate(16 2)">
            <g className="st-sway" style={{ transformOrigin: '0 -8px' }}>
              <ellipse cx="-5" cy="-20" rx="4.5" ry="13" fill={fur} transform="rotate(-14 -5 -20)" />
              <ellipse cx="-5" cy="-20" rx="2" ry="9" fill="#F2B6C2" transform="rotate(-14 -5 -20)" />
              <ellipse cx="3" cy="-21" rx="4.5" ry="13" fill={fur} transform="rotate(8 3 -21)" />
            </g>
            <ellipse cx="0" cy="0" rx="11" ry="10" fill={fur} />
            <g className="st-blink" style={{ transformOrigin: '4px -2px' }}><circle cx="4" cy="-2" r="2" fill={eye} /></g>
            <path d="M9 2l2 1l-2 1z" fill="#E58A9A" />
            <path d="M8 6l7-1M8 7l6 2" stroke={eye} strokeWidth=".5" opacity=".5" />
          </g>
        </> : <>
          <path d="M-14 34c-5-14-2-28 14-30c16 2 19 16 14 30z" fill={fur} />
          <path d="M-6 34c-2-9 0-16 6-17c6 1 8 8 6 17z" fill={belly} />
          <ellipse cx="-8" cy="34" rx="7" ry="3" fill={patch} /><ellipse cx="8" cy="34" rx="7" ry="3" fill={patch} />
          <g transform="translate(0 -6)">
            <g className="st-sway" style={{ transformOrigin: '0 -8px' }}>
              <ellipse cx="-5" cy="-20" rx="4.5" ry="13" fill={fur} transform="rotate(-8 -5 -20)" />
              <ellipse cx="-5" cy="-20" rx="2" ry="9" fill="#F2B6C2" transform="rotate(-8 -5 -20)" />
              <ellipse cx="5" cy="-20" rx="4.5" ry="13" fill={fur} transform="rotate(8 5 -20)" />
              <ellipse cx="5" cy="-20" rx="2" ry="9" fill="#F2B6C2" transform="rotate(8 5 -20)" />
            </g>
            <ellipse cx="0" cy="0" rx="12" ry="11" fill={fur} />
            <g className="st-blink" style={{ transformOrigin: '0 -2px' }}><circle cx="-4.5" cy="-2" r="2" fill={eye} /><circle cx="4.5" cy="-2" r="2" fill={eye} /></g>
            <path d="M-1.6 3h3.2L0 5z" fill="#E58A9A" />
            <path d="M-4 5l-8 0M-4 6.5l-7 2M4 5l8 0M4 6.5l7 2" stroke={eye} strokeWidth=".5" opacity=".5" />
          </g>
        </>}
      </g>
    </g>
  )
}

export type PetKind = 'cat' | 'dog' | 'rabbit' | 'none'
export const petOf = (v?: string): PetKind => (v === 'dog' || v === 'rabbit' || v === 'none' ? v : 'cat')
export const PET_LABEL: Record<PetKind, string> = { cat: 'kucing', dog: 'anjing', rabbit: 'kelinci', none: 'tanpa hewan' }

/** One of the couple's two animals (tone 0 or 1) of the chosen kind, drawn with feet at y+34. */
export function Pet({ kind, tone, L, x, y, walking, flip }: { kind: PetKind; tone: 0 | 1; L: StoryLook; x: number; y: number; walking?: boolean; flip?: boolean }) {
  if (kind === 'none') return null
  if (kind === 'cat') return tone ? <Cat fur={L.catB} stripe={L.catBStripe} belly="#FFF3E0" eye={L.catEye} x={x} y={y} walking={walking} flip={flip} /> : <Cat fur={L.catA} stripe={L.catAStripe} belly="#F4EFE8" eye={L.catEye} x={x} y={y} walking={walking} flip={flip} />
  const eye = '#2E211B'
  if (kind === 'dog') return tone ? <Dog fur="#F4EFE8" patch="#6B5446" belly="#FFFFFF" eye={eye} x={x} y={y} walking={walking} flip={flip} /> : <Dog fur="#D9A066" patch="#A86B3C" belly="#F6E3C8" eye={eye} x={x} y={y} walking={walking} flip={flip} />
  return tone ? <Rabbit fur="#B9A89A" patch="#8F7D6F" belly="#EFE6DC" eye={eye} x={x} y={y} walking={walking} flip={flip} /> : <Rabbit fur="#F7F3EE" patch="#DCD2C6" belly="#FFFFFF" eye={eye} x={x} y={y} walking={walking} flip={flip} />
}

export function Tree({ x, L }: { x: number; L: StoryLook }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M58 360C62 300 60 240 52 190C46 150 30 120 14 104M58 250C66 214 84 188 108 172M54 200C42 180 40 160 44 138" stroke={L.trunk} strokeWidth="9" fill="none" strokeLinecap="round" />
      <path d="M50 360c4-60 8-120 4-170" stroke={L.trunk} strokeWidth="14" fill="none" strokeLinecap="round" />
      <g className="st-sway" style={{ transformOrigin: `60px 220px` }}>
        {[[10, 98, 34], [44, 74, 40], [86, 92, 36], [116, 160, 30], [60, 120, 30], [26, 140, 26], [92, 136, 28], [-6, 132, 22]].map(([cx, cy, r], i) => (
          <g key={i}>
            <circle cx={cx} cy={cy} r={r} fill={i % 2 ? L.leaf : L.leafDeep} opacity=".92" />
            <circle cx={cx - r * 0.3} cy={cy - r * 0.35} r={r * 0.45} fill={L.leafLight} opacity=".55" />
            {L.blossomTree && <circle cx={cx + r * 0.3} cy={cy + r * 0.1} r={r * 0.16} fill={L.pink} opacity=".9" />}
          </g>
        ))}
      </g>
    </g>
  )
}

/** Arched stone doorway, drawn at 0,0 (180 wide, threshold at y=250). */
export function Doorway({ L, open }: { L: StoryLook; open?: boolean }) {
  const night = L.time === 'night'
  return (
    <g>
        <path d="M0 250V110C0 50 40 6 90 6S180 50 180 110V250Z" fill={L.stone} />
        {Array.from({ length: 11 }, (_, i) => {
          const a = Math.PI - (i / 10) * Math.PI, cx = 90 + Math.cos(a) * 80, cy = 110 - Math.sin(a) * 80
          return <rect key={i} x={cx - 11} y={cy - 8} width="22" height="16" rx="3" fill={i % 2 ? L.stoneDeep : L.stoneLight} transform={`rotate(${-(a * 180) / Math.PI + 90} ${cx} ${cy})`} />
        })}
        {[130, 160, 190, 220].map((y, i) => <g key={y}><rect x="2" y={y} width="20" height="14" rx="3" fill={i % 2 ? L.stoneLight : L.stoneDeep} /><rect x="158" y={y + 10} width="20" height="14" rx="3" fill={i % 2 ? L.stoneDeep : L.stoneLight} /></g>)}
        {open ? <>
        {/* opening: warm room light behind the door leaf (the leaf is a separate, animated element) */}
        <defs><radialGradient id={`dlight-${L.key}`} cx=".5" cy=".75" r=".8"><stop offset="0" stopColor="#FFF1C9" /><stop offset=".6" stopColor="#F9D38A" /><stop offset="1" stopColor={L.goldDeep} /></radialGradient></defs>
        <path d="M24 250V116C24 66 54 32 90 32S156 66 156 116V250Z" fill={`url(#dlight-${L.key})`} />
        <path d="M44 250v-40c0-10 8-16 18-16h56c10 0 18 6 18 16v40z" fill={L.sofa} opacity=".55" />
        <path d="M24 250V116C24 66 54 32 90 32S156 66 156 116V250" fill="none" stroke={L.goldDeep} strokeWidth="5" />
        </> : <>
        <path d="M24 250V116C24 66 54 32 90 32S156 66 156 116V250Z" fill={L.door} />
        <path d="M24 250V116C24 66 54 32 90 32S156 66 156 116V250" fill="none" stroke={L.goldDeep} strokeWidth="5" />
        {[50, 72, 94, 116, 138].map((x) => <path key={x} d={`M${x} ${x < 60 || x > 130 ? 80 : 40}V250`} stroke={L.doorDeep} strokeWidth="2" opacity=".6" />)}
        <path d="M30 120h120M30 210h120" stroke={L.doorDeep} strokeWidth="5" strokeLinecap="round" />
        <path d="M34 120c10-8 22-8 30 0M34 210c10-8 22-8 30 0" stroke={L.ink} strokeWidth="2.4" fill="none" />
        <circle cx="132" cy="170" r="6" fill="none" stroke={L.goldDeep} strokeWidth="3" />
        {night && <><defs><radialGradient id={`dglow-${L.key}`}><stop offset="0" stopColor={L.gold} stopOpacity=".55" /><stop offset="1" stopColor={L.gold} stopOpacity="0" /></radialGradient></defs><circle cx="90" cy="100" r="60" fill={`url(#dglow-${L.key})`} className="st-glow" /><rect x="80" y="70" width="20" height="26" rx="4" fill="#FFE59A" stroke={L.goldDeep} strokeWidth="2" /></>}
        </>}
        <path d="M-8 250h196l8 14H-16z" fill={L.stoneDeep} />
    </g>
  )
}

/** Wide storybook garden (600×420). The scene pans across it; cats walk and sit; leaves sway. */
export function GardenScene({ L, pet = 'cat', style }: { L: StoryLook; pet?: PetKind; style?: CSSProperties }) {
  const night = L.time === 'night', dusk = L.time === 'dusk'
  return (
    <svg aria-hidden="true" viewBox="0 0 600 420" width="100%" style={{ display: 'block', overflow: 'visible', ...style }} preserveAspectRatio="xMidYMax meet">
      <defs>
        <linearGradient id={`sky-${L.key}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={L.sky[0]} stopOpacity="0" /><stop offset=".55" stopColor={L.sky[0]} stopOpacity=".55" /><stop offset="1" stopColor={L.sky[1]} />
        </linearGradient>
        <radialGradient id={`glow-${L.key}`}><stop offset="0" stopColor={L.gold} stopOpacity=".55" /><stop offset="1" stopColor={L.gold} stopOpacity="0" /></radialGradient>
      </defs>
      {(night || dusk) && <rect x="-200" y="0" width="1000" height="380" fill={`url(#sky-${L.key})`} />}
      {dusk && <circle className="st-sun" cx="470" cy="120" r="46" fill={L.gold} opacity=".75" />}
      {night && <>
        <path d="M478 58a34 34 0 1 0 30 52a28 28 0 1 1-30-52z" fill="#FFF3C4" />
        {[[80, 40], [160, 90], [250, 30], [330, 70], [560, 40], [400, 20], [40, 120], [540, 140]].map(([x, y], i) => <g key={i} className="st-twinkle" style={{ animationDelay: `${i * 0.37}s`, transformOrigin: `${x}px ${y}px` }}>{i % 3 ? <circle cx={x} cy={y} r="1.8" fill="#FFF3C4" /> : <SparkleG x={x} y={y} s={12} c="#FFF3C4" />}</g>)}
      </>}
      {/* far hills */}
      <path d="M-200 330C-60 300 60 312 170 318C300 326 420 296 600 306C700 312 760 320 800 326V420H-200Z" fill={L.leafLight} opacity={night ? 0.25 : 0.45} />
      <Tree x={70} L={L} />
      {/* arched stone doorway */}
      <g transform="translate(330 120)"><Doorway L={L} /></g>
      {/* grass */}
      <path d="M-200 360C-120 342-40 352 40 346C140 338 240 352 330 348C430 344 520 334 600 340C680 346 760 350 800 352V420H-200Z" fill={L.leaf} />
      <path d="M-200 380C-80 368 40 376 140 372C260 368 380 380 480 374C580 368 700 376 800 378V420H-200Z" fill={L.leafDeep} opacity=".7" />
      {[20, 120, 210, 300, 420, 520, 580].map((x, i) => <path key={x} className="st-grass" style={{ animationDelay: `${i * 0.2}s`, transformOrigin: `${x}px 370px` }} d={`M${x} 372c-2-10 0-18 4-24M${x + 6} 372c1-8 4-14 9-18M${x - 6} 372c-2-6-6-10-10-12`} stroke={L.leafDeep} strokeWidth="2.4" fill="none" strokeLinecap="round" />)}
      <g className="st-a st-catin" style={d(500)}><Pet kind={pet} tone={0} L={L} x={170} y={326} walking /></g>
      <g className="st-a st-pop" style={{ ...d(900), transformOrigin: '520px 360px' }}><Pet kind={pet} tone={1} L={L} x={520} y={328} /></g>
    </svg>
  )
}

// ---------- cosy living room ----------
export function RoomScene({ L, bride, groom, pet = 'cat', style }: { L: StoryLook; bride?: string; groom?: string; pet?: PetKind; style?: CSSProperties }) {
  const frame = (x: number, photo: string | undefined, label: string, delay: number) => (
    <g className="st-a st-swing" style={{ ...d(delay), transformOrigin: `${x + 24}px 46px` }}>
      <path d={`M${x + 24} 46L${x + 6} 70M${x + 24} 46L${x + 42} 70`} stroke={L.goldDeep} strokeWidth="1.4" />
      <rect x={x} y="68" width="48" height="58" rx="3" fill={L.gold} stroke={L.goldDeep} strokeWidth="3" />
      <rect x={x + 6} y="74" width="36" height="46" fill={L.pink} />
      {photo ? <image href={photo} x={x + 6} y="74" width="36" height="46" preserveAspectRatio="xMidYMid slice" /> : <text x={x + 24} y="104" textAnchor="middle" fontSize="18" fill={L.ink} style={{ fontFamily: 'var(--f-yellowtail)' }}>{label}</text>}
    </g>
  )
  return (
    <svg aria-hidden="true" viewBox="0 0 390 330" width="100%" style={{ display: 'block', overflow: 'visible', ...style }}>
      <defs><radialGradient id={`lamp-${L.key}`}><stop offset="0" stopColor="#FFE7A8" stopOpacity=".75" /><stop offset="1" stopColor="#FFE7A8" stopOpacity="0" /></radialGradient></defs>
      <ellipse cx="200" cy="300" rx="190" ry="34" fill={L.rug} />
      {/* lamp */}
      <circle className="st-glow" cx="40" cy="120" r="70" fill={`url(#lamp-${L.key})`} />
      <path d="M40 140V292M26 292h28" stroke={L.trunk} strokeWidth="5" strokeLinecap="round" />
      <path d="M18 142l8-44h28l8 44z" fill={L.lamp} />
      {/* shelf */}
      <g transform="translate(330 120)">
        <rect x="0" y="0" width="52" height="176" rx="3" fill={L.stoneLight} stroke={L.goldDeep} strokeWidth="3" />
        {[40, 82, 124].map((y) => <path key={y} d={`M2 ${y}h48`} stroke={L.goldDeep} strokeWidth="3" />)}
        {[[6, 10, L.pink], [16, 14, L.lilac], [26, 8, L.leaf], [34, 12, L.gold], [6, 52, L.leafDeep], [16, 56, L.pinkDeep], [28, 50, L.lilac], [6, 94, L.gold], [18, 98, L.pink], [30, 92, L.ink]].map(([x, y, c], i) => <rect key={i} x={x as number} y={y as number} width="8" height={38 - ((y as number) % 40 > 9 ? 8 : 0)} rx="1.5" fill={c as string} />)}
        <path d="M14 136c0-10 6-16 12-16s12 6 12 16z" fill={L.leaf} /><rect x="16" y="134" width="20" height="16" rx="2" fill={L.pinkDeep} />
        <g className="st-a st-pop" style={{ ...d(1400), transformOrigin: '30px -6px' }}><path d="M20-2c4-6 14-6 18 0c-6 2-12 2-18 0z" fill="#fff" stroke={L.ink} strokeWidth="1" /><circle cx="36" cy="-4" r="1" fill={L.ink} /></g>
      </g>
      {frame(118, groom, 'G', 300)}
      {frame(196, bride, 'B', 450)}
      {/* sofa */}
      <g className="st-a st-rise" style={d(150)}>
        <rect x="80" y="200" width="230" height="64" rx="22" fill={L.sofa} />
        <rect x="100" y="166" width="190" height="56" rx="20" fill={L.sofaLight} />
        <path d="M163 172v46M227 172v46" stroke={L.sofa} strokeWidth="3" />
        <rect x="62" y="196" width="40" height="76" rx="18" fill={L.sofa} />
        <rect x="288" y="196" width="40" height="76" rx="18" fill={L.sofa} />
        <path d="M100 272v14M292 272v14" stroke={L.trunk} strokeWidth="5" strokeLinecap="round" />
        <path d="M118 196c-6-14 2-26 18-22c-2 10-8 18-18 22z" fill="#FDF1F3" stroke={L.pinkDeep} strokeWidth="1.4" />
      </g>
      <g className="st-a st-pop" style={{ ...d(700), transformOrigin: '205px 200px' }}><Pet kind={pet} tone={1} L={L} x={205} y={168} /></g>
      <g className="st-a st-catin" style={d(900)}><Pet kind={pet} tone={0} L={L} x={110} y={262} walking /></g>
      <g className="st-a st-roll" style={d(1200)}><circle cx="300" cy="294" r="9" fill="#fff" stroke={L.ink} strokeWidth="1.4" /><path d="M296 289l4 3l4-3l-1 5h-6z" fill={L.ink} /></g>
    </svg>
  )
}

// ---------- frames ----------
/** Ornate gold frame around a portrait (photo or monogram). Hangs from a nail and settles with a swing. */
export function GoldFrame({ L, src, alt, initial, w = 200 }: { L: StoryLook; src?: string; alt: string; initial: string; w?: number }) {
  const h = w * 1.22
  return (
    <div style={{ position: 'relative', width: w, height: h }}>
      <div style={{ position: 'absolute', left: '15%', right: '15%', top: '13%', bottom: '13%', overflow: 'hidden', background: L.pink, borderRadius: 2 }}>
        {src
          ? <img src={src} alt={alt} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          : <div role="img" aria-label={alt} style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--f-yellowtail)', fontSize: w * 0.42, color: L.ink }}>{initial}</div>}
        <span className="st-shine" aria-hidden="true" />
      </div>
      <svg aria-hidden="true" viewBox="0 0 200 244" width={w} height={h} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <defs>
          <linearGradient id={`gf-${L.key}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={L.goldLight} /><stop offset=".5" stopColor={L.gold} /><stop offset="1" stopColor={L.goldDeep} /></linearGradient>
        </defs>
        <path fillRule="evenodd" fill={`url(#gf-${L.key})`} stroke={L.goldDeep} strokeWidth="1.5"
          d="M14 22C30 26 40 12 56 16C74 4 90 10 100 2C110 10 126 4 144 16C160 12 170 26 186 22C182 40 196 50 190 66C200 84 192 100 196 122C192 144 200 160 190 178C196 194 182 204 186 222C170 218 160 232 144 228C126 240 110 234 100 242C90 234 74 240 56 228C40 232 30 218 14 222C18 204 4 194 10 178C0 160 8 144 4 122C8 100 0 84 10 66C4 50 18 40 14 22Z M30 32H170V212H30Z" />
        <rect x="30" y="32" width="140" height="180" fill="none" stroke={L.goldDeep} strokeWidth="2.5" />
        <rect x="24" y="26" width="152" height="192" fill="none" stroke={L.goldLight} strokeWidth="1.2" opacity=".8" />
        {[[22, 24], [178, 24], [22, 220], [178, 220]].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="7" fill={L.goldLight} stroke={L.goldDeep} strokeWidth="1.4" /><circle cx={x} cy={y} r="2.4" fill={L.goldDeep} /></g>)}
        <path d="M84 6c6-8 26-8 32 0c-6 6-26 6-32 0z" fill={L.goldLight} stroke={L.goldDeep} strokeWidth="1.2" />
        <path d="M100 0v10" stroke={L.goldDeep} strokeWidth="2" />
        {[60, 140].map((x) => <path key={x} d={`M${x} 18c4-4 10-4 14 0M${x} 228c4 4 10 4 14 0`} stroke={L.goldDeep} strokeWidth="1.4" fill="none" />)}
      </svg>
    </div>
  )
}

/** Scalloped "stamp" / wavy frames for the gallery collage (CSS masks keep the photo itself intact). */
export function StampFrame({ src, alt, kind, color, w, h, onClick }: { src: string; alt: string; kind: 'stamp' | 'wavy' | 'oval'; color: string; w: number; h: number; onClick?: () => void }) {
  const pad = kind === 'stamp' ? 8 : 9
  const mask = kind === 'stamp'
    ? 'linear-gradient(#000 0 0) content-box, radial-gradient(circle 4px at 4px 4px, #0000 97%, #000) -4px -4px / 8px 8px'
    : undefined
  return (
    <button type="button" onClick={onClick} aria-label={`Perbesar ${alt}`} style={{ all: 'unset', cursor: 'zoom-in', display: 'block', width: w, height: h, boxSizing: 'border-box', padding: pad, background: color, borderRadius: kind === 'oval' ? '50%' : kind === 'wavy' ? 18 : 0, WebkitMask: mask, mask, boxShadow: kind === 'stamp' ? undefined : `0 0 0 3px ${color}66` }}>
      <img src={src} alt={alt} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', borderRadius: kind === 'oval' ? '50%' : kind === 'wavy' ? 12 : 0 }} />
    </button>
  )
}

// ---------- gift & envelope ----------
export function GiftEnvelope({ L, w = 180 }: { L: StoryLook; w?: number }) {
  return (
    <svg aria-hidden="true" width={w} height={w * 0.62} viewBox="0 0 180 112" style={{ overflow: 'visible' }}>
      <g className="st-a st-drop" style={d(100)}>
        <rect x="14" y="44" width="70" height="62" rx="4" fill={L.giftBox} />
        <rect x="14" y="44" width="70" height="62" rx="4" fill="#000" opacity=".08" transform="translate(48 0) scale(.3 1)" />
        <rect x="44" y="44" width="10" height="62" fill={L.giftRibbon} />
        <g className="st-lid" style={{ transformOrigin: '14px 44px' }}>
          <rect x="8" y="30" width="82" height="18" rx="4" fill={L.giftBox} />
          <rect x="44" y="30" width="10" height="18" fill={L.giftRibbon} />
          <path d="M49 30c-6-14-22-18-24-8c-1 7 12 9 24 8zM49 30c6-14 22-18 24-8c1 7-12 9-24 8z" fill="none" stroke={L.giftRibbon} strokeWidth="5" strokeLinejoin="round" />
        </g>
      </g>
      <g className="st-a st-slideR" style={d(350)}>
        <g transform="rotate(-12 130 70)">
          <rect x="94" y="46" width="76" height="50" rx="4" fill={L.envelope} stroke={L.pinkDeep} strokeWidth="1.4" />
          <path d="M94 50l38 28l38-28" fill="none" stroke={L.pinkDeep} strokeWidth="1.6" />
          <path d="M126 70c-4-6 4-10 6-4c2-6 10-2 6 4l-6 6z" fill={L.ink} />
        </g>
      </g>
      <g className="st-twinkle" style={{ transformOrigin: '96px 20px' }}><SparkleG x={96} y={20} s={16} c={L.gold} /></g>
    </svg>
  )
}

// ---------- calendar week with a heart drawn round the date ----------
export function WeekStrip({ L, date }: { L: StoryLook; date: Date }) {
  const dow = (date.getDay() + 6) % 7 // Monday = 0
  const start = new Date(date); start.setDate(date.getDate() - dow)
  const days = Array.from({ length: 7 }, (_, i) => { const x = new Date(start); x.setDate(start.getDate() + i); return x })
  const names = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2, textAlign: 'center', width: '100%', maxWidth: 330, margin: '0 auto' }}>
      {names.map((n) => <span key={n} style={{ fontSize: 10, letterSpacing: '.08em', textTransform: 'uppercase', color: L.text, opacity: 0.75 }}>{n}</span>)}
      {days.map((x, i) => (
        <span key={i} style={{ position: 'relative', fontSize: 14, padding: '10px 0', color: i === dow ? L.ink : L.text, fontWeight: i === dow ? 700 : 400 }}>
          {x.getDate()}
          {i === dow && (
            <svg aria-hidden="true" viewBox="0 0 60 56" width="46" height="44" style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-52%)', overflow: 'visible' }}>
              <path className="st-a st-draw" style={d(700)} pathLength={1} d="M30 52C12 40 3 30 5 18C7 8 18 3 26 10c2 2 3 4 4 6c1-2 2-4 4-6c8-7 19-2 21 8c2 12-7 22-25 34" fill="none" stroke={L.pinkDeep} strokeWidth="2.6" strokeLinecap="round" />
            </svg>
          )}
        </span>
      ))}
    </div>
  )
}

/** Scatter of stickers placed absolutely inside a scene; each pops in, then idles (float / twinkle / flutter). */
export function Stickers({ items }: { items: { node: ReactNode; style: CSSProperties; delay: number; idle?: 'float' | 'twinkle' | 'spin' | 'none' }[] }) {
  return (
    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {items.map((it, i) => (
        <div key={i} className="st-a st-pop" style={{ position: 'absolute', ...it.style, ...d(it.delay) }}>
          <div className={it.idle === 'none' ? '' : it.idle === 'twinkle' ? 'st-twinkle' : it.idle === 'spin' ? 'st-spinslow' : 'st-float'} style={{ animationDelay: `${(i % 5) * 0.4}s` }}>{it.node}</div>
        </div>
      ))}
    </div>
  )
}
