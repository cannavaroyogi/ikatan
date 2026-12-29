'use client'
import { useState, type CSSProperties } from 'react'
import { F } from '@/lib/fonts'
import { longDate, primaryEvent, timeRange } from '@/lib/format'
import type { CoverProps } from './types'

// Points along the road path (in the 300×300 board space), start → home.
const ROAD = [[45, 255], [76, 224], [110, 180], [158, 200], [205, 205], [236, 138], [250, 60]]
const TREES = [{ x: 30, y: 40 }, { x: 70, y: 70 }, { x: 160, y: 90 }, { x: 40, y: 150 }, { x: 150, y: 270 }, { x: 270, y: 150 }]
const upright: CSSProperties = { transformOrigin: '50% 100%', transform: 'rotateZ(40deg) rotateX(-58deg)' }

export function JourneyCover({ c, guest, onOpen }: CoverProps) {
  const e = primaryEvent(c)
  const cps = [
    ...c.story.filter((s) => s.title).slice(0, 6).map((s) => ({ date: s.date.toUpperCase(), title: s.title, text: s.text })),
    { date: longDate(e?.date).toUpperCase(), title: e?.title && c.events.length < 2 ? e.title : 'Akad & Resepsi', text: [e?.venue, timeRange(e)].filter(Boolean).join(' · ') + '. Kami tunggu kehadiranmu!' },
  ]
  const n = cps.length
  const pos = cps.map((_, i) => ROAD[n === 1 ? 6 : Math.round((i * 6) / (n - 1))])
  const [i, setI] = useState(0)
  const last = n - 1
  const cp = cps[i]
  const [px, py] = pos[i]
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: '#BFE6F5', fontFamily: F.baloo, color: '#1D3557' }}>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: '22px 20px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', zIndex: 2, gap: 10 }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.16em', color: '#2E6F95' }}>THE JOURNEY OF</span>
          <h1 style={{ margin: 0, fontSize: 30, fontWeight: 800, lineHeight: 1.05 }}>{c.bride.nickname} &amp; {c.groom.nickname}</h1>
        </div>
        <span style={{ background: '#1D3557', color: '#FFFFFF', fontSize: 14, fontWeight: 700, padding: '6px 12px', borderRadius: 999, whiteSpace: 'nowrap' }}>Checkpoint {i + 1}/{n}</span>
      </div>

      <div style={{ position: 'absolute', left: 0, right: 0, top: 100, height: 420, perspective: 1000, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        <div style={{ position: 'relative', width: 300, height: 300, transformStyle: 'preserve-3d', transform: 'rotateX(58deg) rotateZ(-40deg)' }}>
          <div style={{ position: 'absolute', inset: 0, background: '#7CC576', borderRadius: 22, boxShadow: '0 0 0 10px #5FA65A, 0 40px 0 10px #4B7F3F' }} />
          <svg style={{ position: 'absolute', inset: 0 }} width="300" height="300" viewBox="0 0 300 300" aria-hidden="true">
            <path d="M230 300C220 250 270 230 300 200V300z" fill="#59B4E3" />
            <path className="ripple" d="M234 300C226 258 268 236 300 208" stroke="#BFE6F5" strokeWidth="2" fill="none" strokeDasharray="6 6" />
            <path d="M45 255C70 235 80 200 110 180C140 160 175 225 205 205C240 182 225 110 250 60" stroke="#F3DDA6" strokeWidth="16" fill="none" strokeLinecap="round" />
            <path d="M45 255C70 235 80 200 110 180C140 160 175 225 205 205C240 182 225 110 250 60" stroke="#E2C27E" strokeWidth="2" fill="none" strokeDasharray="4 8" />
          </svg>
          {TREES.map((t, k) => (
            <div key={k} style={{ position: 'absolute', left: t.x, top: t.y, width: 0, height: 0, transformStyle: 'preserve-3d' }}>
              <div style={{ position: 'absolute', left: -12, bottom: 0, width: 24, height: 40, ...upright }}>
                <svg width="24" height="40" viewBox="0 0 24 40" aria-hidden="true"><rect x="10" y="28" width="4" height="12" fill="#8A5A3B" /><path d="M12 0L24 30H0z" fill="#2F8F4E" /><path d="M12 0L24 30H12z" fill="#247A40" /></svg>
              </div>
            </div>
          ))}
          {pos.map(([x, y], k) => (
            <div key={k} style={{ position: 'absolute', left: x, top: y, width: 0, height: 0, transformStyle: 'preserve-3d' }}>
              <button onClick={() => setI(k)} aria-label={`Checkpoint ${k + 1}: ${cps[k].title}`} style={{ position: 'absolute', left: -16, top: -16, width: 32, height: 32, borderRadius: '50%', border: 0, cursor: 'pointer', background: k <= i ? 'rgba(231,111,81,0.35)' : 'rgba(29,53,87,0.15)' }} />
              <div style={{ position: 'absolute', left: -2, bottom: 0, width: 34, height: 52, transformOrigin: '2px 100%', transform: 'rotateZ(40deg) rotateX(-58deg)', pointerEvents: 'none' }}>
                <div style={{ position: 'absolute', left: 0, bottom: 0, width: 3, height: 52, background: '#1D3557' }} />
                <div className="flag-wave" style={{ position: 'absolute', left: 3, top: 0, width: 28, height: 20, background: k <= i ? '#E76F51' : '#9AA9BC', color: '#FFFFFF', fontSize: 13, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', transformOrigin: '0 50%' }}>{k + 1}</div>
              </div>
            </div>
          ))}
          <div style={{ position: 'absolute', left: 230, top: 30, width: 0, height: 0, transformStyle: 'preserve-3d' }}>
            <div style={{ position: 'absolute', left: -30, bottom: 0, width: 60, height: 56, ...upright }}>
              <svg width="60" height="56" viewBox="0 0 60 56" aria-hidden="true"><path d="M4 24L30 4l26 20z" fill="#E76F51" /><rect x="8" y="24" width="44" height="32" fill="#FFF7EA" /><rect x="25" y="36" width="10" height="20" fill="#C9A15A" /><rect x="13" y="30" width="7" height="7" fill="#59B4E3" /><rect x="40" y="30" width="7" height="7" fill="#59B4E3" /></svg>
            </div>
          </div>
          <div style={{ position: 'absolute', left: px, top: py, width: 0, height: 0, transformStyle: 'preserve-3d', transition: 'left .9s ease-in-out, top .9s ease-in-out' }}>
            <div className="pulse-ring" style={{ position: 'absolute', left: -22, top: -22, width: 44, height: 44, borderRadius: '50%', border: '3px solid #FFFFFF', boxSizing: 'border-box' }} />
            <div style={{ position: 'absolute', left: -22, bottom: 0, width: 44, height: 58, ...upright }}>
              <svg className="walk" width="44" height="58" viewBox="0 0 44 58" role="img" aria-label={`Pemain: ${c.bride.nickname} dan ${c.groom.nickname}`}>
                <circle cx="12" cy="12" r="8" fill="#F4C9A0" /><path d="M4 9a8 8 0 0 1 16 0c-3-3-13-3-16 0z" fill="#5B3A29" /><path d="M4 22h16l4 26H0z" fill="#FFFFFF" stroke="#E9A0B8" strokeWidth="2" />
                <circle cx="32" cy="12" r="8" fill="#E9B98E" /><path d="M24 9a8 8 0 0 1 16 0c-2-2-14-2-16 0z" fill="#1D1D1D" /><rect x="25" y="22" width="14" height="22" rx="3" fill="#1D3557" />
                <rect x="26" y="44" width="5" height="12" fill="#1D3557" /><rect x="33" y="44" width="5" height="12" fill="#1D3557" /><path d="M20 30h5" stroke="#F4C9A0" strokeWidth="4" strokeLinecap="round" /><path d="M22 18l2-3 2 3-2 3z" fill="#E76F51" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      <div style={{ position: 'absolute', left: 16, right: 16, bottom: 24, background: '#FFFFFF', borderRadius: 24, padding: 20, boxShadow: '0 10px 0 #1D3557', border: '3px solid #1D3557', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span key={'d' + i} className="rise" style={{ fontSize: 13, fontWeight: 700, color: '#C2492C', letterSpacing: '0.08em' }}>{cp.date}</span>
        <span key={'t' + i} className="rise d1" style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.1 }}>{cp.title}</span>
        <span key={'x' + i} className="rise d2" style={{ fontSize: 15, lineHeight: 1.4, color: '#34507A', minHeight: 42 }}>{cp.text}</span>
        <div style={{ display: 'flex', gap: 6, margin: '6px 0 4px' }} aria-hidden="true">{cps.map((_, k) => <span key={k} style={{ flex: 1, height: 8, borderRadius: 4, background: k <= i ? '#E76F51' : '#DCE3EC', transition: 'background .4s' }} />)}</div>
        <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
          <button onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0} aria-label="Checkpoint sebelumnya" style={{ width: 52, height: 52, borderRadius: 16, border: '3px solid #1D3557', background: '#FFFFFF', color: '#1D3557', fontSize: 20, fontWeight: 800, cursor: 'pointer', opacity: i === 0 ? 0.4 : 1 }}>‹</button>
          {i < last
            ? <button className="press" onClick={() => setI(i + 1)} style={{ flex: 1, height: 52, borderRadius: 16, border: '3px solid #1D3557', background: '#FFD166', color: '#1D3557', fontFamily: F.baloo, fontSize: 17, fontWeight: 800, cursor: 'pointer' }}>Lanjut jalan ›</button>
            : <button className="press" onClick={onOpen} style={{ flex: 1, height: 52, borderRadius: 16, border: '3px solid #1D3557', background: '#C2492C', color: '#FFFFFF', fontFamily: F.baloo, fontSize: 17, fontWeight: 800, cursor: 'pointer' }}>Buka undangan</button>}
        </div>
        <span style={{ fontSize: 13, color: '#34507A', textAlign: 'center' }}>Pemain tamu: <b>{guest || 'Tamu Undangan'}</b> · <button onClick={onOpen} style={{ background: 'none', border: 0, padding: 0, color: '#1D3557', textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit', fontSize: 13 }}>lewati</button></span>
      </div>
    </div>
  )
}
