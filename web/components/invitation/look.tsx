/**
 * Per-theme "look" for themes 1–15: section rhythm (plain / tinted / patterned / contrast bands),
 * section dividers, background motifs, title ornaments, floating particles and layout variants.
 * Everything decorative is aria-hidden; motion is disabled by the global prefers-reduced-motion rule.
 */
import type { CSSProperties, ReactNode } from 'react'
import type { Theme, ThemeSlug } from './themes'

export type BandKind = 'plain' | 'alt' | 'pattern' | 'dark'
export type SectionKey = 'couple' | 'quote' | 'events' | 'story' | 'gallery' | 'rsvp' | 'gifts' | 'wishes'
type Divider = 'organic' | 'wave' | 'scallop' | 'torn' | 'zigzag' | 'chevron' | 'arches' | 'hills' | 'slant' | 'pixel' | 'tumpal' | 'fade' | 'line'
type Particle = 'petals' | 'leaves' | 'stars' | 'hearts' | 'confetti' | 'bubbles' | 'sparkle' | null
type Tokens = { bg: string; text: string; muted: string; accent: string; onAccent: string; surface: string; border: string }

export type Look = {
  couple: 'stack' | 'side' | 'cards'
  events: 'cards' | 'ticket' | 'timeline' | 'calendar'
  gallery: 'grid' | 'masonry' | 'polaroid' | 'carousel'
  quote: 'band' | 'note' | 'dialog'
  story: 'line' | 'zigzag'
  divider: Divider
  pattern: (c: string) => string
  patternColor?: string
  alt: string
  dark: Tokens
  particle: Particle
  particleColors: string[]
  motif: (c: string) => ReactNode // small title ornament
  corner?: (c: string) => ReactNode // corner sprig for patterned/dark bands
  bands?: Partial<Record<SectionKey, BandKind>>
  labels?: [string, string] // bride / groom kicker
}

const enc = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
const op = (c: string, a: number) => `fill="${c}" fill-opacity="${a}"`
const st = (c: string, a: number, w = 1.2) => `fill="none" stroke="${c}" stroke-opacity="${a}" stroke-width="${w}"`

// ---------- background motifs (tileable SVG) ----------
const P = {
  leaves: (c: string) => enc(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><g ${st(c, 0.13)}><path d="M14 40c10-14 26-14 32-6c-8 10-22 12-32 6z"/><path d="M14 40l32-6"/><path d="M62 82c6-12 20-16 28-10c-6 10-18 14-28 10z"/><path d="M62 82l28-10"/></g><circle cx="70" cy="22" r="2" ${op(c, 0.12)}/><circle cx="30" cy="76" r="1.6" ${op(c, 0.12)}/></svg>`),
  kawung: (c: string) => enc(`<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44"><g ${op(c, 0.1)}><ellipse cx="22" cy="9" rx="6" ry="9"/><ellipse cx="22" cy="35" rx="6" ry="9"/><ellipse cx="9" cy="22" rx="9" ry="6"/><ellipse cx="35" cy="22" rx="9" ry="6"/></g><circle cx="22" cy="22" r="2" ${op(c, 0.18)}/><g ${op(c, 0.06)}><circle cx="0" cy="0" r="4"/><circle cx="44" cy="0" r="4"/><circle cx="0" cy="44" r="4"/><circle cx="44" cy="44" r="4"/></g></svg>`),
  grid: (c: string) => enc(`<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><path d="M28 0H0v28" ${st(c, 0.08, 1)}/></svg>`),
  petals: (c: string) => enc(`<svg xmlns="http://www.w3.org/2000/svg" width="110" height="110" viewBox="0 0 110 110"><g transform="translate(28 30)" ${op(c, 0.16)}>${[0, 72, 144, 216, 288].map((r) => `<ellipse rx="4" ry="8" cy="-8" transform="rotate(${r})"/>`).join('')}</g><circle cx="28" cy="30" r="3" ${op(c, 0.28)}/><g transform="translate(82 80) scale(.7)" ${op(c, 0.13)}>${[0, 72, 144, 216, 288].map((r) => `<ellipse rx="4" ry="8" cy="-8" transform="rotate(${r})"/>`).join('')}</g><circle cx="78" cy="22" r="2" ${op(c, 0.18)}/><circle cx="24" cy="88" r="2.4" ${op(c, 0.14)}/></svg>`),
  lattice: (c: string) => enc(`<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36"><path d="M18 0L36 18L18 36L0 18Z" ${st(c, 0.11, 1)}/><circle cx="18" cy="18" r="1.4" ${op(c, 0.2)}/></svg>`),
  speckle: (c: string) => enc(`<svg xmlns="http://www.w3.org/2000/svg" width="70" height="70" viewBox="0 0 70 70"><g ${op(c, 0.13)}><circle cx="8" cy="12" r="1"/><circle cx="40" cy="6" r="1.4"/><circle cx="62" cy="30" r="1"/><circle cx="22" cy="44" r="1.6"/><circle cx="50" cy="58" r="1"/><circle cx="12" cy="64" r="1.2"/><circle cx="34" cy="28" r=".8"/></g><path d="M44 40c4-3 8-3 12 0" ${st(c, 0.12)}/></svg>`),
  frangipani: (c: string) => enc(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><g transform="translate(34 36)" ${op(c, 0.13)}>${[0, 72, 144, 216, 288].map((r) => `<path d="M0 0c-6-8-4-18 4-20c4 6 2 14-4 20z" transform="rotate(${r})"/>`).join('')}</g><path d="M78 108c8-22 22-34 38-38M86 92l-10-6M94 84l-8-10M104 76l-4-12" ${st(c, 0.12)}/></svg>`),
  star8: (c: string) => enc(`<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 56 56"><g ${st(c, 0.12, 1)}><rect x="18" y="18" width="20" height="20"/><rect x="18" y="18" width="20" height="20" transform="rotate(45 28 28)"/></g><circle cx="28" cy="28" r="2" ${op(c, 0.16)}/><g ${op(c, 0.1)}><circle cx="0" cy="0" r="2"/><circle cx="56" cy="0" r="2"/><circle cx="0" cy="56" r="2"/><circle cx="56" cy="56" r="2"/></g></svg>`),
  sunarch: (c: string) => enc(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><path d="M8 40a14 14 0 0 1 28 0" ${st(c, 0.16, 1.4)}/><path d="M14 40a8 8 0 0 1 16 0" ${st(c, 0.12, 1.2)}/><circle cx="50" cy="16" r="3" ${op(c, 0.16)}/><circle cx="48" cy="54" r="1.6" ${op(c, 0.14)}/></svg>`),
  stars: (c: string) => enc(`<svg xmlns="http://www.w3.org/2000/svg" width="130" height="130" viewBox="0 0 130 130"><g ${op(c, 0.5)}><circle cx="10" cy="14" r=".9"/><circle cx="70" cy="40" r=".7"/><circle cx="110" cy="10" r="1"/><circle cx="40" cy="92" r=".8"/><circle cx="96" cy="110" r=".9"/><circle cx="122" cy="70" r=".6"/></g><path d="M30 46l2 6l6 2l-6 2l-2 6l-2-6l-6-2l6-2z" ${op(c, 0.35)}/><path d="M100 70l1.4 4l4 1.4l-4 1.4l-1.4 4l-1.4-4l-4-1.4l4-1.4z" ${op(c, 0.3)}/></svg>`),
  rings: (c: string) => enc(`<svg xmlns="http://www.w3.org/2000/svg" width="110" height="110" viewBox="0 0 110 110"><circle cx="26" cy="28" r="14" ${st(c, 0.12, 2)}/><circle cx="84" cy="80" r="8" ${op(c, 0.09)}/><circle cx="80" cy="22" r="3" ${op(c, 0.13)}/><circle cx="20" cy="88" r="5" ${st(c, 0.1, 1.5)}/></svg>`),
  clouds: (c: string) => enc(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="96" viewBox="0 0 32 24" shape-rendering="crispEdges"><path d="M4 4h5v1h2v1h3v1h2v3H0V7h2V5h2z" fill="#FFFFFF" fill-opacity=".55"/><path d="M22 15h2v1h1v-1h2v1h1v2h-1v1h-1v1h-1v1h-1v-1h-1v-1h-1v-1h-1v-2h1z" ${op(c, 0.22)}/></svg>`),
  iso: (c: string) => enc(`<svg xmlns="http://www.w3.org/2000/svg" width="52" height="60" viewBox="0 0 52 60"><g ${st(c, 0.12, 1)}><path d="M26 6l18 10v20l-18 10l-18-10V16z"/><path d="M8 16l18 10l18-10M26 26v20"/></g></svg>`),
  confetti: (c: string) => enc(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96" shape-rendering="crispEdges"><rect x="8" y="10" width="6" height="6" fill="#FF4F9A" fill-opacity=".28"/><rect x="58" y="18" width="5" height="5" fill="#26C6DA" fill-opacity=".3"/><rect x="34" y="52" width="6" height="6" fill="#FFC93C" fill-opacity=".38"/><rect x="80" y="64" width="5" height="5" fill="#7B61FF" fill-opacity=".25"/><rect x="14" y="78" width="4" height="4" fill="#4CD964" fill-opacity=".3"/><path d="M72 40h3v3h-3zM75 37h3v3h-3zM69 37h3v3h-3z" fill="${c}" fill-opacity=".14"/></svg>`),
  linen: (c: string) => enc(`<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 8 8"><path d="M0 0h8M0 4h8M0 0v8M4 0v8" ${st(c, 0.07, 1)}/></svg>`),
  sketch: (c: string) => enc(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="90" viewBox="0 0 120 90"><g ${st(c, 0.14, 1.1)} stroke-linecap="round"><path d="M8 20c10-6 20-6 30 0s20 6 30 0"/><path d="M10 24c10-6 20-6 30 0"/><path d="M70 66c8-5 16-5 24 0s16 5 24 0"/></g><circle cx="96" cy="22" r="7" fill="${c}" fill-opacity=".06"/><circle cx="24" cy="70" r="10" fill="${c}" fill-opacity=".05"/></svg>`),
  paper: (c: string) => enc(`<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60" viewBox="0 0 60 60"><g ${op(c, 0.12)}><circle cx="6" cy="9" r=".8"/><circle cx="31" cy="4" r=".6"/><circle cx="52" cy="20" r=".9"/><circle cx="17" cy="33" r=".7"/><circle cx="44" cy="46" r=".8"/><circle cx="9" cy="54" r=".6"/><circle cx="28" cy="22" r=".5"/><circle cx="56" cy="56" r=".6"/></g><path d="M36 30c4-2 8-2 12 1" ${st(c, 0.1)}/></svg>`),
  topo: (c: string) => enc(`<svg xmlns="http://www.w3.org/2000/svg" width="140" height="140" viewBox="0 0 140 140"><g ${st(c, 0.1, 1.2)}><path d="M-10 40c30-20 60 20 90 0s50-10 70 0"/><path d="M-10 100c30-20 60 20 90 0s50-10 70 0"/></g><path d="M20 70c20-10 40 10 60-4" fill="none" stroke="${c}" stroke-opacity=".16" stroke-width="1.6" stroke-dasharray="4 5"/><path d="M104 56a6 6 0 1 1 12 0c0 6-6 12-6 12s-6-6-6-12z" ${op(c, 0.13)}/></svg>`),
}

// ---------- title motifs ----------
const M = {
  sprig: (c: string) => <svg width="120" height="22" viewBox="0 0 120 22" fill="none" stroke={c} strokeWidth="1.3"><path d="M6 11h38M76 11h38" /><path d="M60 3v16" /><path d="M60 8c-6-4-12-3-14 0c4 4 10 4 14 0zM60 8c6-4 12-3 14 0c-4 4-10 4-14 0z" fill={c} fillOpacity=".25" /><circle cx="60" cy="19" r="1.6" fill={c} /></svg>,
  gunungan: (c: string) => <svg width="120" height="26" viewBox="0 0 120 26" fill="none" stroke={c} strokeWidth="1.3"><path d="M4 18h40M76 18h40" /><path d="M60 2c6 6 12 12 14 20H46c2-8 8-14 14-20z" fill={c} fillOpacity=".18" /><path d="M60 8v14M54 16l6-4l6 4" /><circle cx="44" cy="18" r="1.6" fill={c} /><circle cx="76" cy="18" r="1.6" fill={c} /></svg>,
  line: (c: string) => <svg width="56" height="10" viewBox="0 0 56 10"><rect x="0" y="4" width="56" height="2" fill={c} /></svg>,
  flower: (c: string) => <svg width="120" height="24" viewBox="0 0 120 24" fill="none" stroke={c} strokeWidth="1.2"><path d="M6 12h40M74 12h40" /><g transform="translate(60 12)" fill={c} fillOpacity=".55" stroke="none">{[0, 72, 144, 216, 288].map((r) => <ellipse key={r} rx="3.4" ry="6.5" cy="-6" transform={`rotate(${r})`} />)}</g><circle cx="60" cy="12" r="2.6" fill="#FFFFFF" stroke="none" /><circle cx="49" cy="12" r="1.6" fill={c} /><circle cx="71" cy="12" r="1.6" fill={c} /></svg>,
  crown: (c: string) => <svg width="130" height="24" viewBox="0 0 130 24" fill="none" stroke={c} strokeWidth="1.2"><path d="M4 14h42M84 14h42" /><path d="M50 18l-3-12l9 6l9-9l9 9l9-6l-3 12z" fill={c} fillOpacity=".2" /><path d="M50 21h30" /><path d="M46 14l-4-3l-4 3l4 3z" fill={c} /><path d="M84 14l4-3l4 3l-4 3z" fill={c} /></svg>,
  twig: (c: string) => <svg width="120" height="24" viewBox="0 0 120 24" fill="none" stroke={c} strokeWidth="1.5" strokeLinecap="round"><path d="M14 14c30-6 62-6 92 0" /><path d="M34 12c-2-6 2-9 6-9c0 5-2 8-6 9zM60 11c0-6 4-8 8-8c-1 5-4 8-8 8zM86 12c-2-6 2-9 6-9c0 5-2 8-6 9z" fill={c} fillOpacity=".3" /></svg>,
  frangipani: (c: string) => <svg width="120" height="26" viewBox="0 0 120 26" fill="none" stroke={c} strokeWidth="1.2"><path d="M4 13h40M76 13h40" /><g transform="translate(60 13)" fill={c} fillOpacity=".7" stroke="none">{[0, 72, 144, 216, 288].map((r) => <path key={r} d="M0 0c-4-6-3-12 3-13c3 4 1 10-3 13z" transform={`rotate(${r})`} />)}</g><circle cx="60" cy="13" r="2" fill="#FFF3C4" stroke="none" /></svg>,
  star8: (c: string) => <svg width="120" height="26" viewBox="0 0 120 26" fill="none" stroke={c} strokeWidth="1.2"><path d="M4 13h40M76 13h40" /><rect x="53" y="6" width="14" height="14" /><rect x="53" y="6" width="14" height="14" transform="rotate(45 60 13)" fill={c} fillOpacity=".18" /><circle cx="60" cy="13" r="2" fill={c} /></svg>,
  sun: (c: string) => <svg width="120" height="26" viewBox="0 0 120 26" fill="none" stroke={c} strokeWidth="1.5"><path d="M4 22h112" /><path d="M46 22a14 14 0 0 1 28 0" fill={c} fillOpacity=".25" /><path d="M60 4v4M47 9l3 3M73 9l-3 3M40 17h4M76 17h4" strokeLinecap="round" /></svg>,
  moon: (c: string) => <svg width="120" height="26" viewBox="0 0 120 26" fill="none" stroke={c} strokeWidth="1"><path d="M4 13h38M78 13h38" strokeDasharray="1 4" strokeLinecap="round" /><path d="M64 4a9 9 0 1 0 0 18a7 7 0 1 1 0-18z" fill={c} fillOpacity=".85" stroke="none" /><path d="M50 7l1 3l3 1l-3 1l-1 3l-1-3l-3-1l3-1z" fill={c} stroke="none" className="twinkle" /><path d="M74 15l.8 2l2 .8l-2 .8l-.8 2l-.8-2l-2-.8l2-.8z" fill={c} stroke="none" /></svg>,
  blobs: (c: string) => <svg width="90" height="24" viewBox="0 0 90 24"><circle cx="30" cy="12" r="7" fill={c} fillOpacity=".55" /><circle cx="46" cy="12" r="9" fill={c} /><circle cx="62" cy="12" r="5" fill={c} fillOpacity=".35" /></svg>,
  cube: (c: string) => <svg width="120" height="28" viewBox="0 0 120 28" fill="none" stroke={c} strokeWidth="1.4"><path d="M4 14h40M76 14h40" /><path d="M60 3l11 6v12l-11 6l-11-6V9z" fill={c} fillOpacity=".15" /><path d="M49 9l11 6l11-6M60 15v12" /></svg>,
  pin: (c: string) => <svg width="130" height="28" viewBox="0 0 130 28" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round"><path d="M6 20h44M80 20h44" strokeDasharray="2 6" /><path d="M58 10a7 7 0 1 1 14 0c0 7-7 14-7 14s-7-7-7-14z" fill={c} stroke="none" /><circle cx="65" cy="10" r="2.6" fill="#FFFFFF" stroke="none" /></svg>,
  brush: (c: string) => <svg width="120" height="20" viewBox="0 0 120 20" fill="none" stroke={c} strokeLinecap="round"><path d="M14 12c18-6 34-6 46-2s30 4 46-2" strokeWidth="2.2" /><path d="M20 15c16-4 30-4 40-1" strokeWidth="1" strokeOpacity=".6" /><circle cx="60" cy="9" r="3" fill={c} fillOpacity=".5" stroke="none" /></svg>,
  pxHearts: (c: string, c2: string) => <svg width="96" height="16" viewBox="0 0 48 8" shapeRendering="crispEdges">{[0, 1, 2].map((i) => <path key={i} transform={`translate(${6 + i * 13} 0)`} d="M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z" fill={i === 1 ? c : c2} />)}</svg>,
}

// ---------- corner sprigs ----------
const C = {
  leaf: (c: string) => <svg width="110" height="110" viewBox="0 0 110 110" fill="none" stroke={c} strokeWidth="1.4"><path d="M4 106C30 70 50 40 100 6" /><path d="M30 70c-14-4-20-14-18-24c12 2 18 12 18 24zM48 48c-4-14 0-24 10-28c4 12-2 22-10 28zM66 32c12-6 24-4 30 4c-10 8-22 6-30-4zM40 60c14-2 24 4 26 14c-12 2-22-4-26-14z" fill={c} fillOpacity=".16" /></svg>,
  flower: (c: string) => <svg width="110" height="110" viewBox="0 0 110 110"><g transform="translate(30 30)" fill={c} fillOpacity=".38">{[0, 60, 120, 180, 240, 300].map((r) => <ellipse key={r} rx="7" ry="15" cy="-14" transform={`rotate(${r})`} />)}</g><circle cx="30" cy="30" r="6" fill={c} fillOpacity=".7" /><g transform="translate(76 22) scale(.55)" fill={c} fillOpacity=".3">{[0, 72, 144, 216, 288].map((r) => <ellipse key={r} rx="7" ry="15" cy="-14" transform={`rotate(${r})`} />)}</g><circle cx="22" cy="78" r="4" fill={c} fillOpacity=".3" /></svg>,
  batik: (c: string) => <svg width="96" height="96" viewBox="0 0 96 96" fill="none" stroke={c} strokeWidth="1.2"><path d="M0 0h96L0 96z" fill={c} fillOpacity=".08" /><path d="M8 8h60L8 68z" /><g fill={c} fillOpacity=".22" stroke="none"><ellipse cx="28" cy="20" rx="5" ry="8" /><ellipse cx="20" cy="28" rx="8" ry="5" /><ellipse cx="36" cy="28" rx="8" ry="5" /><ellipse cx="28" cy="36" rx="5" ry="8" /></g></svg>,
  frangipani: (c: string) => <svg width="120" height="120" viewBox="0 0 120 120"><path d="M0 120C20 80 50 50 110 30" fill="none" stroke={c} strokeOpacity=".4" strokeWidth="2" /><path d="M30 86c-16-2-26-12-26-22c16 0 26 10 26 22zM56 62c-6-14-2-26 8-30c6 12 0 24-8 30z" fill={c} fillOpacity=".2" />{[[84, 40, 1], [40, 40, 0.7]].map(([x, y, s], k) => <g key={k} transform={`translate(${x} ${y}) scale(${s})`} fill="#FFFFFF" fillOpacity=".9">{[0, 72, 144, 216, 288].map((r) => <path key={r} d="M0 0c-6-9-4-18 4-19c4 6 2 14-4 19z" transform={`rotate(${r})`} />)}<circle r="3" fill="#F3C25B" /></g>)}</svg>,
  lantern: (c: string) => <svg width="70" height="130" viewBox="0 0 70 130" fill="none" stroke={c} strokeWidth="1.3"><path d="M35 0v34" /><path d="M24 34h22l6 12v34l-6 12H24l-6-12V46z" fill={c} fillOpacity=".14" /><path d="M24 34l11-8l11 8M18 46h34M18 80h34M35 92v14" /><path d="M35 54c6 6 6 14 0 18c-6-4-6-12 0-18z" fill={c} fillOpacity=".55" className="twinkle" style={{ animationDuration: '3s' }} /></svg>,
  sun: (c: string) => <svg width="120" height="70" viewBox="0 0 120 70" fill="none" stroke={c} strokeWidth="1.6"><path d="M20 70a40 40 0 0 1 80 0" fill={c} fillOpacity=".14" /><path d="M34 70a26 26 0 0 1 52 0" /><path d="M48 70a12 12 0 0 1 24 0" fill={c} fillOpacity=".3" /></svg>,
  filigree: (c: string) => <svg width="90" height="90" viewBox="0 0 90 90" fill="none" stroke={c} strokeWidth="1.2"><path d="M6 6h78M6 6v78" /><path d="M14 14h40M14 14v40" strokeOpacity=".6" /><path d="M14 14c18 0 30 12 30 30c-10 0-16-6-16-14c0-6 4-10 10-10" /><circle cx="6" cy="6" r="3" fill={c} /></svg>,
  moon: (c: string) => <svg width="110" height="110" viewBox="0 0 110 110"><path d="M70 14a28 28 0 1 0 26 40a22 22 0 1 1-26-40z" fill={c} fillOpacity=".85" /><g fill={c}><path className="twinkle" d="M24 30l2 5l5 2l-5 2l-2 5l-2-5l-5-2l5-2z" /><path className="twinkle" style={{ animationDelay: '1s' }} d="M40 80l1.4 3.6l3.6 1.4l-3.6 1.4l-1.4 3.6l-1.4-3.6l-3.6-1.4l3.6-1.4z" /></g></svg>,
}

const dark = (bg: string, text: string, muted: string, accent: string, onAccent: string, surface: string, border: string): Tokens => ({ bg, text, muted, accent, onAccent, surface, border })

const BASE_BANDS: Record<SectionKey, BandKind> = { couple: 'pattern', quote: 'dark', events: 'alt', story: 'plain', gallery: 'dark', rsvp: 'alt', gifts: 'plain', wishes: 'pattern' }

export const LOOKS: Partial<Record<ThemeSlug, Look>> = {
  sage: { couple: 'side', events: 'cards', gallery: 'masonry', quote: 'band', story: 'line', divider: 'wave', pattern: P.leaves, alt: '#F0EDE4', dark: dark('#2F4A3A', '#FBF8F3', '#D3DED6', '#D9B77E', '#1F2A24', '#3A5847', '#5A7864'), particle: 'leaves', particleColors: ['#8FA98F', '#D9B77E'], motif: M.sprig, corner: C.leaf },
  jawa: { couple: 'stack', events: 'calendar', gallery: 'grid', quote: 'band', story: 'line', divider: 'tumpal', pattern: P.kawung, alt: '#EFE2C6', dark: dark('#3B2416', '#F3E3C3', '#DCC7A2', '#C9A45C', '#2A190E', '#4A2F1E', '#6B4A2E'), particle: null, particleColors: [], motif: M.gunungan, corner: C.batik, bands: { gallery: 'pattern', wishes: 'alt', story: 'dark' }, labels: ['Mempelai putri', 'Mempelai kakung'] },
  monokrom: { couple: 'side', events: 'timeline', gallery: 'grid', quote: 'band', story: 'line', divider: 'line', pattern: P.grid, alt: '#F3F3F3', dark: dark('#111111', '#FFFFFF', '#C4C4C4', '#FFFFFF', '#111111', '#1C1C1C', '#FFFFFF'), particle: null, particleColors: [], motif: M.line, bands: { events: 'dark', gallery: 'plain', story: 'alt' }, labels: ['01 — The Bride', '02 — The Groom'] },
  blush: { couple: 'cards', events: 'cards', gallery: 'polaroid', quote: 'band', story: 'zigzag', divider: 'scallop', pattern: P.petals, alt: '#FAE5E2', dark: dark('#A34D5A', '#FFFFFF', '#FBE6E3', '#FFFFFF', '#8E3D49', '#B05C68', '#E4A2AA'), particle: 'petals', particleColors: ['#EBA9AE', '#F6C9C4', '#FFFFFF'], motif: M.flower, corner: C.flower, bands: { gallery: 'alt', rsvp: 'pattern', story: 'plain' } },
  royal: { couple: 'side', events: 'ticket', gallery: 'grid', quote: 'band', story: 'line', divider: 'chevron', pattern: P.lattice, alt: '#14213D', dark: dark('#081022', '#F1E6CF', '#CFC5AE', '#D4AF6A', '#14213D', '#0F1A33', '#4A5A7B'), particle: 'sparkle', particleColors: ['#D4AF6A', '#F1E6CF'], motif: M.crown, corner: C.filigree },
  rustic: { couple: 'cards', events: 'ticket', gallery: 'polaroid', quote: 'note', story: 'line', divider: 'torn', pattern: P.speckle, alt: '#E6D3B6', dark: dark('#5A3A22', '#FAF4EA', '#E9DAC5', '#E8C99A', '#3E2A1C', '#6B4A30', '#8A6A4A'), particle: 'leaves', particleColors: ['#6E7F4E', '#8A9A6A'], motif: M.twig, corner: C.leaf, bands: { quote: 'pattern', gallery: 'alt', story: 'dark' } },
  bali: { couple: 'stack', events: 'calendar', gallery: 'carousel', quote: 'band', story: 'zigzag', divider: 'wave', pattern: P.frangipani, alt: '#E3EFE9', dark: dark('#0F4C4A', '#F4F1E6', '#D2E4DD', '#F3C25B', '#0F3130', '#145B58', '#3A8480'), particle: 'petals', particleColors: ['#FFFFFF', '#FBE7B2'], motif: M.frangipani, corner: C.frangipani, bands: { events: 'dark', gallery: 'pattern', quote: 'alt' } },
  islami: { couple: 'stack', events: 'cards', gallery: 'grid', quote: 'band', story: 'line', divider: 'arches', pattern: P.star8, alt: '#EFE7D3', dark: dark('#0E5A43', '#F7F3EA', '#D8E8DF', '#C8A96A', '#0E4535', '#13684E', '#3A876C'), particle: 'sparkle', particleColors: ['#C8A96A', '#F7F3EA'], motif: M.star8, corner: C.lantern },
  terracotta: { couple: 'side', events: 'calendar', gallery: 'masonry', quote: 'band', story: 'zigzag', divider: 'hills', pattern: P.sunarch, alt: '#EBD5BD', dark: dark('#9C4430', '#FFFFFF', '#FCE6D9', '#FBF5EC', '#8E3A24', '#A84E38', '#E9A889'), particle: null, particleColors: [], motif: M.sun, corner: C.sun, bands: { gallery: 'pattern', wishes: 'alt', story: 'dark' } },
  celestial: { couple: 'stack', events: 'timeline', gallery: 'carousel', quote: 'band', story: 'line', divider: 'fade', pattern: P.stars, patternColor: '#E9D8A6', alt: '#111938', dark: dark('#050919', '#E6EAF5', '#B4BDDD', '#E9D8A6', '#0B1026', '#0E1530', '#2E3870'), particle: 'stars', particleColors: ['#E9D8A6', '#FFFFFF'], motif: M.moon, corner: C.moon, bands: { couple: 'pattern', events: 'dark', gallery: 'pattern', wishes: 'dark' } },
  dimensi: { couple: 'cards', events: 'cards', gallery: 'carousel', quote: 'band', story: 'zigzag', divider: 'slant', pattern: P.rings, alt: '#DDD5F1', dark: dark('#241B3D', '#FFFFFF', '#D3C9EE', '#A897DB', '#241B3D', '#2F2550', '#5B4B8A'), particle: 'bubbles', particleColors: ['#A897DB', '#F6B5D3', '#9FD8F5'], motif: M.blobs },
  pixel: { couple: 'side', events: 'ticket', gallery: 'grid', quote: 'dialog', story: 'line', divider: 'pixel', pattern: P.clouds, patternColor: '#E43B44', alt: '#A7DCF8', dark: dark('#FFE066', '#1A1C2C', '#3B3363', '#C8202B', '#FFFFFF', '#FFFFFF', '#1A1C2C'), particle: 'hearts', particleColors: ['#E43B44', '#FF8FB1'], motif: (c) => M.pxHearts(c, '#FFFFFF'), labels: ['PLAYER 1', 'PLAYER 2'], bands: { gallery: 'pattern', wishes: 'alt', quote: 'plain' } },
  kubus: { couple: 'side', events: 'calendar', gallery: 'grid', quote: 'band', story: 'line', divider: 'slant', pattern: P.iso, alt: '#FFD5C0', dark: dark('#12343B', '#FFE4D6', '#C6DADB', '#F2A07B', '#12343B', '#1B4650', '#2F7F7A'), particle: null, particleColors: [], motif: M.cube, bands: { events: 'dark', gallery: 'pattern' } },
  arcade: { couple: 'side', events: 'ticket', gallery: 'grid', quote: 'dialog', story: 'line', divider: 'pixel', pattern: P.confetti, alt: '#E3F8FF', dark: dark('#6C4CF5', '#FFFFFF', '#F1EDFF', '#FFC93C', '#2B1B4A', '#5B3BE0', '#2B1B4A'), particle: 'confetti', particleColors: ['#FF4F9A', '#FFC93C', '#26C6DA', '#7B61FF', '#4CD964'], motif: (c) => M.pxHearts(c, '#FFC93C'), labels: ['PLAYER 1', 'PLAYER 2'], bands: { quote: 'dark', events: 'alt', gallery: 'pattern', wishes: 'alt' } },
  // ---- 25–30 · Ilustrasi ----
  kakao: { couple: 'side', events: 'cards', gallery: 'masonry', quote: 'band', story: 'line', divider: 'wave', pattern: P.linen, patternColor: '#8A6A52', alt: '#F2E9DC', dark: dark('#49372D', '#FBF6ED', '#E9DCCB', '#E9DCCB', '#3B2C24', '#5A463A', '#8A6A52'), particle: 'leaves', particleColors: ['#D0B99F', '#8E9775'], motif: M.twig, corner: C.leaf, bands: { couple: 'plain', events: 'pattern', gallery: 'alt', wishes: 'alt' } },
  dongeng: { couple: 'stack', events: 'timeline', gallery: 'polaroid', quote: 'note', story: 'zigzag', divider: 'hills', pattern: P.leaves, patternColor: '#78876C', alt: '#E9EEE3', dark: dark('#46543F', '#F8F5EC', '#E0E7DA', '#E0E7DA', '#2F3A2A', '#55644C', '#78876C'), particle: 'leaves', particleColors: ['#A8B69B', '#78876C'], motif: M.sprig, corner: C.leaf, bands: { quote: 'alt', gallery: 'plain', story: 'pattern' } },
  mauve: { couple: 'cards', events: 'cards', gallery: 'carousel', quote: 'band', story: 'zigzag', divider: 'scallop', pattern: P.petals, patternColor: '#A77C86', alt: '#F7E9E7', dark: dark('#684A50', '#FCF7F5', '#F2DFDC', '#F2DFDC', '#4C363B', '#775760', '#A77C86'), particle: 'petals', particleColors: ['#D2A3A4', '#F2DFDC', '#FFFFFF'], motif: M.flower, corner: C.flower, bands: { gallery: 'alt', rsvp: 'pattern', story: 'plain' } },
  lavender: { couple: 'side', events: 'timeline', gallery: 'masonry', quote: 'band', story: 'line', divider: 'fade', pattern: P.sketch, patternColor: '#62566F', alt: '#F1ECF6', dark: dark('#62566F', '#FAF8FC', '#E7E0EF', '#E7E0EF', '#3E3548', '#6F6280', '#8E7AAE'), particle: 'sparkle', particleColors: ['#B8A4D4', '#FFFFFF'], motif: M.brush, bands: { couple: 'pattern', events: 'alt', gallery: 'plain', story: 'pattern' } },
  tanah: { couple: 'side', events: 'calendar', gallery: 'grid', quote: 'band', story: 'zigzag', divider: 'organic', pattern: P.paper, patternColor: '#754B3A', alt: '#EFE2D0', dark: dark('#754B3A', '#F7F0E5', '#F0E2D0', '#F0E2D0', '#4A2F24', '#83574A', '#B86F50'), particle: null, particleColors: [], motif: M.sun, corner: C.sun, bands: { gallery: 'pattern', story: 'dark', wishes: 'alt' } },
  hutan: { couple: 'stack', events: 'ticket', gallery: 'grid', quote: 'band', story: 'line', divider: 'tumpal', pattern: P.kawung, patternColor: '#3E5949', alt: '#EEE4D2', dark: dark('#2F4538', '#F6F1E7', '#E4D2B2', '#E4D2B2', '#2C3B31', '#3E5949', '#C9AE80'), particle: 'petals', particleColors: ['#FFFFFF', '#F6F1E7'], motif: M.gunungan, corner: C.batik, labels: ['Mempelai putri', 'Mempelai kakung'], bands: { events: 'dark', gallery: 'pattern', story: 'alt' } },
  journey: { couple: 'cards', events: 'timeline', gallery: 'polaroid', quote: 'band', story: 'line', divider: 'hills', pattern: P.topo, alt: '#DDF1F9', dark: dark('#1D3557', '#FFFFFF', '#CBD9EB', '#FFD166', '#1D3557', '#26426A', '#FFD166'), particle: null, particleColors: [], motif: M.pin, bands: { gallery: 'alt', rsvp: 'pattern' } },
}

export function lookOf(t: Theme): Look {
  return LOOKS[t.slug] || LOOKS.sage!
}

export function bandOf(look: Look, k: SectionKey): BandKind {
  return look.bands?.[k] || BASE_BANDS[k]
}

/** Theme tokens for a section rendered on a band. */
export function bandTheme(t: Theme, look: Look, kind: BandKind): Theme {
  if (kind === 'alt') return { ...t, bg: look.alt }
  if (kind === 'dark') return { ...t, ...look.dark, ornament: look.dark.accent }
  return t
}

// ---------- dividers ----------
function dividerPath(d: Divider): { h: number; path?: string } {
  switch (d) {
    case 'organic': return { h: 32, path: 'M0 32V20C10 10 20 24 34 16S56 2 70 12S90 26 100 14V32Z' }
    case 'wave': return { h: 34, path: 'M0 34V18C12 4 26 2 40 12S68 30 82 18S96 6 100 10V34Z' }
    case 'scallop': {
      let s = 'M0 30V14'
      for (let i = 0; i < 10; i++) s += `A5 5 0 0 1 ${(i + 1) * 10} 14`
      return { h: 30, path: s + 'V30Z' }
    }
    case 'torn': return { h: 22, path: 'M0 22V10L4 6L9 11L13 4L19 9L24 3L29 10L35 5L40 12L46 4L51 9L57 3L62 11L68 6L73 12L79 4L84 10L90 5L95 11L100 7V22Z' }
    case 'zigzag': {
      let s = 'M0 20V10'
      for (let i = 0; i < 20; i++) s += `L${i * 5 + 2.5} ${i % 2 ? 10 : 2}`
      return { h: 20, path: s + 'L100 10V20Z' }
    }
    case 'tumpal': {
      let s = 'M0 26V24'
      for (let i = 0; i < 16; i++) s += `L${i * 6.25 + 3.125} 2L${(i + 1) * 6.25} 24`
      return { h: 26, path: s + 'V26Z' }
    }
    case 'chevron': return { h: 30, path: 'M0 30V26L50 2L100 26V30Z' }
    case 'arches': {
      let s = 'M0 34V30'
      for (let i = 0; i < 6; i++) { const x = i * (100 / 6); const w = 100 / 6; s += `L${x} 22Q${x} 8 ${x + w / 2} 4Q${x + w} 8 ${x + w} 22` }
      return { h: 34, path: s + 'V34Z' }
    }
    case 'hills': return { h: 30, path: 'M0 30V20Q12 4 26 14Q38 22 50 10Q64 -2 78 14Q90 24 100 12V30Z' }
    case 'slant': return { h: 36, path: 'M0 36L100 0V36Z' }
    case 'pixel': return { h: 24 }
    default: return { h: 0 }
  }
}

export function Divider({ look, color }: { look: Look; color: string }) {
  const d = look.divider
  if (d === 'line' || d === 'fade') {
    return d === 'fade'
      ? <div aria-hidden="true" style={{ height: 40, marginTop: -40, position: 'relative', zIndex: 1, background: `linear-gradient(to bottom, transparent, ${color})`, pointerEvents: 'none' }} />
      : null
  }
  const { h, path } = dividerPath(d)
  if (d === 'pixel') {
    const steps = [16, 8, 0, 8, 16, 8, 0, 8, 16, 8, 0, 8, 16, 8, 0, 8, 16, 8, 0, 8]
    return (
      <svg aria-hidden="true" viewBox="0 0 100 24" preserveAspectRatio="none" shapeRendering="crispEdges" style={{ display: 'block', width: '100%', height: h, marginTop: -h + 1, position: 'relative', zIndex: 1 }}>
        <path fill={color} d={'M0 24' + steps.map((y, i) => `V${y}H${(i + 1) * 5}`).join('') + 'V24Z'} />
      </svg>
    )
  }
  return (
    <svg aria-hidden="true" viewBox={`0 0 100 ${h}`} preserveAspectRatio="none" style={{ display: 'block', width: '100%', height: h, marginTop: -h + 1, position: 'relative', zIndex: 1 }}>
      <path fill={color} d={path} />
    </svg>
  )
}

// ---------- particles ----------
const SEEDS = [[8, 0, 9], [22, 2.5, 11], [38, 5, 8.5], [55, 1.2, 12], [70, 3.6, 10], [86, 6, 9.5], [94, 4.2, 11.5]]

export function Particles({ look, dense }: { look: Look; dense?: boolean }) {
  const k = look.particle
  if (!k) return null
  const cols = look.particleColors
  const seeds = dense ? SEEDS : SEEDS.slice(0, 5)
  return (
    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 0 }}>
      {seeds.map(([x, delay, dur], i) => {
        const col = cols[i % cols.length]
        const base: CSSProperties = { position: 'absolute', left: `${x}%`, animationDelay: `${delay}s`, animationDuration: `${dur}s` }
        if (k === 'stars' || k === 'sparkle') {
          const s = 6 + (i % 3) * 4
          return <svg key={i} className="twinkle" width={s} height={s} viewBox="0 0 10 10" style={{ ...base, top: `${10 + ((i * 37) % 80)}%`, animationDuration: `${2 + (i % 3)}s` }}><path d="M5 0l1.2 3.8L10 5L6.2 6.2L5 10L3.8 6.2L0 5l3.8-1.2z" fill={col} /></svg>
        }
        if (k === 'hearts') return <svg key={i} className="pt-rise" width="14" height="12" viewBox="0 0 7 6" shapeRendering="crispEdges" style={{ ...base, bottom: -14 }}><path d="M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z" fill={col} /></svg>
        if (k === 'bubbles') { const s = 10 + (i % 3) * 8; return <span key={i} className="pt-rise" style={{ ...base, bottom: -30, width: s, height: s, borderRadius: '50%', background: col, opacity: 0.45 }} /> }
        if (k === 'confetti') return <span key={i} className="pt-fall" style={{ ...base, top: -12, width: 7, height: 7, background: col }} />
        if (k === 'leaves') return <svg key={i} className="pt-fall" width="16" height="16" viewBox="0 0 16 16" style={{ ...base, top: -18 }}><path d="M2 14C2 6 6 2 14 2C14 10 10 14 2 14z" fill={col} fillOpacity=".7" /></svg>
        return <span key={i} className="pt-fall" style={{ ...base, top: -14, width: 10, height: 13, borderRadius: '60% 0 60% 0', background: col, opacity: 0.8 }} />
      })}
    </div>
  )
}

/** Background layer for a band: motif + optional corner sprigs. */
export function BandBackdrop({ look, kind, t }: { look: Look; kind: BandKind; t: Theme }) {
  const patternOn = kind === 'pattern' || kind === 'dark'
  const color = kind === 'dark' ? look.dark.text : look.patternColor || t.accent
  return (
    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0 }}>
      {patternOn && <div style={{ position: 'absolute', inset: 0, backgroundImage: look.pattern(color), opacity: kind === 'dark' ? 0.55 : 1 }} />}
      {kind === 'pattern' && look.corner && (
        <>
          <div style={{ position: 'absolute', top: 6, left: 6, opacity: 0.5, transform: 'scale(.75)', transformOrigin: 'top left' }}>{look.corner(t.ornament)}</div>
          <div style={{ position: 'absolute', bottom: 6, right: 6, transform: 'rotate(180deg) scale(.75)', transformOrigin: 'center', opacity: 0.5 }}>{look.corner(t.ornament)}</div>
        </>
      )}
    </div>
  )
}

export function TitleMotif({ look, t }: { look: Look; t: Theme }) {
  return <div aria-hidden="true" style={{ display: 'flex', justifyContent: 'center', marginTop: 10 }}>{look.motif(t.ornament)}</div>
}
