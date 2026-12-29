'use client'
/** Covers for the "Ilustrasi" collection (25–30): original couple illustration over a per-theme backdrop. */
import type { CSSProperties, ReactNode } from 'react'
import { longDate, primaryEvent } from '@/lib/format'
import { THEME_MAP, type ThemeSlug } from '../themes'
import { CoupleArt, brideHijab } from '../art'
import type { CoverProps } from './types'

const kawungBand = (c: string, bg: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 22 22"><rect width="22" height="22" fill="${bg}"/><g fill="${c}" fill-opacity=".7"><ellipse cx="11" cy="4.5" rx="3" ry="4.5"/><ellipse cx="11" cy="17.5" rx="3" ry="4.5"/><ellipse cx="4.5" cy="11" rx="4.5" ry="3"/><ellipse cx="17.5" cy="11" rx="4.5" ry="3"/></g><circle cx="11" cy="11" r="1.3" fill="${bg}"/></svg>`)}")`

/** Decorative scene behind the couple, sized to a 360×300 box. */
export function IllusDecor({ slug }: { slug: string }) {
  const t = THEME_MAP[slug as ThemeSlug]
  const box: CSSProperties = { position: 'absolute', left: '50%', bottom: 0, width: 360, height: 300, transform: 'translateX(-50%)', pointerEvents: 'none' }
  let art: ReactNode = null
  switch (slug) {
    case 'kakao':
      art = <>
        <circle cx="180" cy="150" r="118" fill="#E9DCCB" />
        <circle cx="180" cy="150" r="138" fill="none" stroke="#8A6A52" strokeOpacity=".35" strokeDasharray="2 7" strokeLinecap="round" strokeWidth="2" />
        <g fill="none" stroke="#8A6A52" strokeOpacity=".5" strokeWidth="1.6" strokeLinecap="round">
          <path d="M40 290C46 240 60 210 84 190M58 236c-10-4-16-12-14-22c10 2 16 10 14 22zM70 210c2-10 10-16 20-16c-2 10-10 16-20 16z" />
          <path d="M320 290C314 240 300 210 276 190M302 236c10-4 16-12 14-22c-10 2-16 10-14 22zM290 210c-2-10-10-16-20-16c2 10 10 16 20 16z" />
        </g>
      </>
      break
    case 'dongeng':
      art = <>
        <path d="M0 290Q90 262 180 276T360 270V300H0Z" fill="#E0E7DA" />
        <g fill="none" stroke="#78876C" strokeWidth="1.8" strokeLinecap="round">
          {[[34, 290, 150], [62, 292, 110], [302, 290, 160], [328, 292, 118]].map(([x, y, h], i) => (
            <g key={i}>
              <path d={`M${x} ${y}C${x - 6} ${y - h / 2} ${x + 8} ${y - h * 0.8} ${x} ${y - h}`} />
              {[0.3, 0.5, 0.7, 0.88].map((k, j) => { const yy = y - h * k; const d = j % 2 ? 1 : -1; return <path key={j} d={`M${x} ${yy}c${d * 10} -4 ${d * 18} -12 ${d * 18} -18c${-d * 10} 0 ${-d * 16} 8 ${-d * 18} 18z`} fill="#A8B69B" fillOpacity=".55" /> })}
            </g>
          ))}
        </g>
        <g fill="#F3E6C4">{[[100, 286], [256, 282], [140, 290], [220, 292]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.4" />)}</g>
      </>
      break
    case 'mauve':
      art = <>
        <path d="M-10 120C60 60 120 190 190 120S320 70 370 120" fill="none" stroke="#F2DFDC" strokeWidth="46" strokeLinecap="round" />
        <path d="M-10 120C60 60 120 190 190 120S320 70 370 120" fill="none" stroke="#D2A3A4" strokeOpacity=".5" strokeWidth="1.4" strokeDasharray="1 6" strokeLinecap="round" />
        <g fill="#D2A3A4" fillOpacity=".7">{[[40, 60, 20], [312, 48, -30], [70, 220, 50], [300, 210, 10], [150, 30, 70], [240, 260, -40]].map(([x, y, r], i) => <ellipse key={i} cx={x} cy={y} rx="5" ry="9" transform={`rotate(${r} ${x} ${y})`} />)}</g>
      </>
      break
    case 'lavender':
      art = <>
        <g style={{ mixBlendMode: 'multiply' }}>
          <circle cx="120" cy="140" r="96" fill="#E7E0EF" /><circle cx="236" cy="168" r="88" fill="#B8A4D4" fillOpacity=".35" /><circle cx="180" cy="80" r="56" fill="#E7E0EF" fillOpacity=".8" />
        </g>
        <g fill="none" stroke="#8E7AAE" strokeOpacity=".55" strokeWidth="1.3" strokeLinecap="round">
          <path d="M40 200c30-12 54-6 70 10M44 210c30-12 54-6 70 10" /><path d="M250 60c26 6 44 20 52 40M256 54c26 6 44 20 52 40" />
          <path d="M60 290c80-10 160-10 240 0" />
        </g>
      </>
      break
    case 'tanah':
      art = <>
        <circle cx="250" cy="96" r="44" fill="#D6A27F" fillOpacity=".6" />
        <path d="M0 230Q70 170 150 214T300 196T360 210V300H0Z" fill="#E2CFB7" />
        <path d="M0 262Q100 222 200 254T360 246V300H0Z" fill="#D6A27F" fillOpacity=".55" />
        <g fill="#B86F50" fillOpacity=".55"><path d="M54 220c0-24 8-40 14-46c6 6 14 22 14 46z" /><path d="M300 200c0-20 6-34 12-40c6 6 12 20 12 40z" /></g>
      </>
      break
    case 'hutan':
      art = <>
        <rect x="40" y="10" width="280" height="280" rx="140" fill="none" stroke="#C9AE80" strokeWidth="1.4" />
        <rect x="52" y="22" width="256" height="256" rx="128" fill="#E4D2B2" fillOpacity=".35" />
        <g fill="#3E5949" fillOpacity=".75">
          {[[40, 290, 1], [320, 290, -1]].map(([x, y, d], i) => <g key={i}>{[0, 1, 2, 3, 4].map((k) => <path key={k} d={`M${x} ${y - k * 26}c${d * 22} -6 ${d * 34} -20 ${d * 36} -32c${-d * 18} 2 ${-d * 30} 14 ${-d * 36} 32z`} />)}</g>)}
        </g>
      </>
      break
  }
  return <svg aria-hidden="true" viewBox="0 0 360 300" style={box}>{art || <circle cx="180" cy="150" r="120" fill={t?.border || '#EEE'} />}</svg>
}

function makeCover(slug: ThemeSlug) {
  return function IllusCover({ c, guest, onOpen }: CoverProps) {
    const t = THEME_MAP[slug]
    const e = primaryEvent(c)
    const long = (c.bride.nickname + c.groom.nickname).length > 13
    const jv = slug === 'hutan'
    return (
      <div style={{ position: 'relative', width: '100%', height: '100%', minHeight: 640, overflow: 'hidden', background: jv ? t.hero : t.bg, color: jv ? t.heroText : t.text, fontFamily: t.body, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        {jv && <><div aria-hidden="true" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 22, backgroundImage: kawungBand('#C9AE80', '#2F4538') }} /><div aria-hidden="true" style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 22, backgroundImage: kawungBand('#C9AE80', '#2F4538') }} /></>}
        {slug === 'tanah' && <div aria-hidden="true" className="paper" style={{ position: 'absolute', inset: 0, opacity: 0.5 }} />}
        <div style={{ position: 'relative', zIndex: 1, padding: '54px 24px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <span className="rise" style={{ fontSize: 11, letterSpacing: '0.3em', textTransform: 'uppercase', opacity: 0.8 }}>The Wedding of</span>
          <h1 className="rise d1" style={{ margin: '6px 0 0', fontFamily: t.names, fontSize: long ? 42 : 52, lineHeight: 1.05, ...t.namesStyle }}>{c.bride.nickname} <span style={{ fontFamily: t.head, fontStyle: 'italic', color: jv ? '#C9AE80' : t.ornament }}>&amp;</span> {c.groom.nickname}</h1>
          <span className="rise d2" style={{ fontSize: 13, letterSpacing: '0.14em', textTransform: 'uppercase', opacity: 0.85 }}>{longDate(e?.date)}</span>
        </div>
        <div className="rise d2" style={{ position: 'relative', flex: 1, width: '100%', minHeight: 300, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
          <IllusDecor slug={slug} />
          <div className="float-slow" style={{ position: 'relative', width: 'min(66%, 250px)' }}>
            <CoupleArt slug={slug} hijab={brideHijab(slug, c.bride_style)} width="100%" label={`Ilustrasi ${c.bride.nickname} dan ${c.groom.nickname}`} />
          </div>
        </div>
        <div style={{ position: 'relative', zIndex: 1, padding: '18px 24px 46px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, width: '100%', boxSizing: 'border-box', background: jv ? 'transparent' : `linear-gradient(to bottom, transparent, ${t.bg} 30%)` }}>
          <span className="rise d3" style={{ fontSize: 12, opacity: 0.8 }}>Kepada Yth. Bapak/Ibu/Saudara/i</span>
          <span className="rise d3" style={{ fontFamily: t.head, fontSize: 21, fontWeight: 600 }}>{guest || 'Tamu Undangan'}</span>
          <button className="rise d4 press" onClick={onOpen} style={{ marginTop: 12, minHeight: 48, padding: '13px 28px', border: 0, cursor: 'pointer', borderRadius: t.btnRadius, background: jv ? '#E4D2B2' : t.accent, color: jv ? '#2C3B31' : t.onAccent, fontFamily: 'inherit', fontSize: 14, fontWeight: 600, letterSpacing: '0.04em' }}>Buka undangan</button>
        </div>
      </div>
    )
  }
}

export const KakaoCover = makeCover('kakao')
export const DongengCover = makeCover('dongeng')
export const MauveCover = makeCover('mauve')
export const LavenderCover = makeCover('lavender')
export const TanahCover = makeCover('tanah')
export const HutanCover = makeCover('hutan')
