'use client'
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { F } from '@/lib/fonts'
import { dayName, dayNum, dotDate, longDate, monthShort, primaryEvent } from '@/lib/format'
import type { CoverProps } from './types'

const fill: CSSProperties = { position: 'relative', width: '100%', height: '100%', minHeight: 640, boxSizing: 'border-box', overflow: 'hidden' }
const btnBase: CSSProperties = { cursor: 'pointer', minHeight: 48, textDecoration: 'none' }

// ---------------- 11 · Dimensi 3D (pointer-reactive layered card) ----------------
export function DimensiCover({ c, guest, onOpen }: CoverProps) {
  const e = primaryEvent(c)
  const [tilt, setTilt] = useState<{ x: number; y: number } | null>(null)
  const onMove = (ev: PointerEvent<HTMLDivElement>) => {
    const r = ev.currentTarget.getBoundingClientRect()
    setTilt({ x: ((ev.clientX - r.left) / r.width - 0.5) * 28, y: -((ev.clientY - r.top) / r.height - 0.5) * 18 })
  }
  return (
    <div style={{ ...fill, background: '#E9E4F4', fontFamily: F.dmSans, color: '#241B3D', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '48px 24px 32px' }}>
      <span style={{ fontFamily: F.unbounded, fontSize: 11, letterSpacing: '0.3em', textTransform: 'uppercase', color: '#5B4B8A' }}>The Wedding of</span>
      <div onPointerMove={onMove} onPointerLeave={() => setTilt(null)} style={{ perspective: 900, marginTop: 34, width: 280, height: 440, touchAction: 'pan-y' }}>
        <div className={tilt ? '' : 'tilt3d'} style={{ position: 'relative', width: 280, height: 440, transformStyle: 'preserve-3d', transition: tilt ? 'transform .12s ease-out' : undefined, transform: tilt ? `rotateY(${tilt.x}deg) rotateX(${tilt.y}deg)` : undefined }}>
          <div style={{ position: 'absolute', inset: 0, borderRadius: 26, background: '#FFFFFF', boxShadow: '0 30px 60px rgba(60,40,110,0.25)' }} />
          <div style={{ position: 'absolute', left: 30, right: 30, top: 30, bottom: 120, borderRadius: '120px 120px 18px 18px', background: '#CFC4EA', transform: 'translateZ(30px)' }} />
          <div style={{ position: 'absolute', left: 56, right: 56, top: 64, bottom: 150, borderRadius: '100px 100px 14px 14px', background: '#A897DB', transform: 'translateZ(55px)' }} />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 112, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, transform: 'translateZ(85px)', color: '#FFFFFF', textShadow: '0 6px 14px rgba(36,27,61,0.35)' }}>
            <h1 style={{ margin: 0, fontFamily: F.unbounded, fontWeight: 700, fontSize: c.bride.nickname.length > 7 ? 28 : 40, lineHeight: 1 }}>{c.bride.nickname}</h1>
            <span style={{ fontFamily: F.unbounded, fontSize: 20 }}>&amp;</span>
            <p style={{ margin: 0, fontFamily: F.unbounded, fontWeight: 700, fontSize: c.groom.nickname.length > 7 ? 28 : 40, lineHeight: 1 }}>{c.groom.nickname}</p>
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 40, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, transform: 'translateZ(40px)' }}>
            <span style={{ fontFamily: F.unbounded, fontWeight: 700, fontSize: 18 }}>{dotDate(e?.date)}</span>
            <span style={{ fontSize: 13, color: '#5B4B8A' }}>{e?.venue || 'Lokasi menyusul'}</span>
          </div>
          <div className="ring-float" style={{ position: 'absolute', left: 105, top: -40, width: 70, height: 70, transformStyle: 'preserve-3d' }}>
            <div className="ring-spin" style={{ width: 70, height: 70, transformStyle: 'preserve-3d' }}>
              <div style={{ position: 'absolute', left: -12, top: 10, width: 50, height: 50, borderRadius: '50%', border: '6px solid #D9A93F', boxSizing: 'border-box', transform: 'rotateX(70deg)' }} />
              <div style={{ position: 'absolute', left: 32, top: 10, width: 50, height: 50, borderRadius: '50%', border: '6px solid #B9BDC9', boxSizing: 'border-box', transform: 'rotateY(60deg) rotateX(70deg)' }} />
            </div>
          </div>
        </div>
      </div>
      <div className="shadow-pulse" style={{ width: 200, height: 18, borderRadius: '50%', background: 'rgba(60,40,110,0.18)', marginTop: 22 }} />
      <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, textAlign: 'center' }}>
        <span style={{ fontSize: 13, color: '#5B4B8A' }}>Kepada Yth.</span>
        <span style={{ fontSize: 18, fontWeight: 600 }}>{guest || 'Tamu Undangan'}</span>
      </div>
      <button className="press" onClick={onOpen} style={{ ...btnBase, border: 0, marginTop: 18, background: '#241B3D', color: '#FFFFFF', fontFamily: F.unbounded, fontSize: 13, letterSpacing: '0.04em', padding: '16px 28px', borderRadius: 999, boxShadow: '0 6px 0 #5B4B8A' }}>Buka undangan</button>
    </div>
  )
}

// ---------------- 12 · Pixel Animasi (sprites jump on tap) ----------------
const PAL: Record<string, string> = { K: '#1A1C2C', S: '#F4C9A0', N: '#29366F', W: '#FFFFFF', R: '#E43B44', B: '#8A5236', P: '#F4A3C4' }
export function Sprite({ rows, w, h, label, className, style, onClick }: { rows: string[]; w: number; h: number; label?: string; className?: string; style?: CSSProperties; onClick?: () => void }) {
  const cells: { x: number; y: number; f: string }[] = []
  rows.forEach((r, y) => r.split('').forEach((ch, x) => { if (PAL[ch]) cells.push({ x, y, f: PAL[ch] }) }))
  const svg = (
    <svg className={className} style={style} width={w} height={h} viewBox={`0 0 ${rows[0].length} ${rows.length}`} shapeRendering="crispEdges" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {cells.map((p, i) => <rect key={i} x={p.x} y={p.y} width="1" height="1" fill={p.f} />)}
    </svg>
  )
  if (!onClick) return svg
  return <button onClick={onClick} aria-label={label ? `Lompat: ${label}` : 'Lompat'} style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', minWidth: 44, minHeight: 44 }}>{svg}</button>
}
export const GROOM = ['...KKKK...', '..KKKKKK..', '..KSSSSK..', '..SKSSKS..', '..SSSSSS..', '...SSSS...', '..NNWWNN..', '.NNNWRNNN.', '.NNNWRNNN.', '.SNNNNNNS.', '..NNNNNN..', '..NN..NN..', '..NN..NN..', '..KK..KK..']
export const BRIDE = ['..WBBBBW..', '.WBBBBBBW.', '.WBSSSSBW.', '.WSKSSKSW.', '.WSSSSSSW.', '.W.SSSS.W.', '..WPWWPW..', '..WWWWWW..', '.SWWWWWWS.', '..WWWWWW..', '.WWWWWWWW.', '.WWWWWWWW.', 'WWWWWWWWWW', 'PPPPPPPPPP']
export const HEART = ['.RR.RR.', 'RRRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...']

function Cloud({ style }: { style: CSSProperties }) {
  return <svg style={style} width="96" height="36" viewBox="0 0 16 6" shapeRendering="crispEdges" aria-hidden="true"><path d="M4 0h5v1h2v1h3v1h2v3H0V3h2V1h2z" fill="#FFFFFF" /></svg>
}

export function PixelCover({ c, guest, onOpen }: CoverProps) {
  const e = primaryEvent(c)
  const [jump, setJump] = useState<'g' | 'b' | null>(null)
  const [hearts, setHearts] = useState(0)
  const hop = (who: 'g' | 'b') => { setJump(who); setHearts((h) => h + 1); setTimeout(() => setJump(null), 420) }
  return (
    <div style={{ ...fill, background: '#6CC4F4', fontFamily: F.pressStart, color: '#1A1C2C', imageRendering: 'pixelated' }}>
      <Cloud style={{ position: 'absolute', top: 70, left: 0, animation: 'cloud 18s steps(56) infinite' }} />
      <Cloud style={{ position: 'absolute', top: 190, left: 0, width: 72, height: 27, animation: 'cloud 26s steps(70) infinite -12s' }} />
      <div style={{ position: 'absolute', top: 56, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, textAlign: 'center', padding: '0 16px' }}>
        <span style={{ fontSize: 10, letterSpacing: '0.1em' }}>THE WEDDING OF</span>
        <h1 style={{ margin: 0, fontWeight: 400, fontSize: c.bride.nickname.length > 7 ? 24 : 34, lineHeight: 1.3, color: '#FFFFFF', textShadow: '4px 4px 0 #1A1C2C', textTransform: 'uppercase' }}>{c.bride.nickname}</h1>
        <span style={{ fontSize: 18, color: '#FFE066', textShadow: '3px 3px 0 #1A1C2C' }}>&amp;</span>
        <p style={{ margin: 0, fontWeight: 400, fontSize: c.groom.nickname.length > 7 ? 24 : 34, lineHeight: 1.3, color: '#FFFFFF', textShadow: '4px 4px 0 #1A1C2C', textTransform: 'uppercase' }}>{c.groom.nickname}</p>
        <span style={{ fontSize: 12, background: '#1A1C2C', color: '#FFE066', padding: '10px 12px' }}>LV.UP {dotDate(e?.date, '.')}</span>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 404, display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 22 }}>
        <Sprite rows={GROOM} w={60} h={84} label="Mempelai pria" onClick={() => hop('g')} className={jump === 'g' ? 'px-jump' : 'px-bob'} />
        <div style={{ position: 'relative', marginBottom: 56 }}>
          <Sprite rows={HEART} w={35} h={30} className="px-heart" />
          {Array.from({ length: Math.min(hearts, 6) }, (_, i) => <Sprite key={hearts - i} rows={HEART} w={14} h={12} className="px-float" style={{ position: 'absolute', left: 10 + ((i * 7) % 20) - 10, top: 0 }} />)}
        </div>
        <Sprite rows={BRIDE} w={60} h={84} label="Mempelai wanita" onClick={() => hop('b')} className={jump === 'b' ? 'px-jump' : 'px-bob d2'} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 488, bottom: 0, background: '#5BB450', borderTop: '8px solid #3E8E3A' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 520, bottom: 0, background: '#9B6B43', borderTop: '8px solid #7A4F2E' }} />
      <div style={{ position: 'absolute', left: 20, right: 20, top: 560, background: '#FFFFFF', border: '4px solid #1A1C2C', boxShadow: '6px 6px 0 #1A1C2C', padding: '16px 14px', display: 'flex', flexDirection: 'column', gap: 10, fontSize: 10, lineHeight: 1.7 }}>
        <span style={{ color: '#5D275D' }}>KEPADA YTH.</span>
        <span style={{ fontSize: 12 }}>{guest || 'Tamu Undangan'}</span>
        <span>Kamu diundang ke quest terindah kami! <span style={{ color: '#5D275D' }}>(Ketuk sprite untuk lompat)</span></span>
      </div>
      <button className="press" onClick={onOpen} style={{ ...btnBase, position: 'absolute', left: 20, right: 20, top: 724, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, background: '#FFE066', color: '#1A1C2C', border: '4px solid #1A1C2C', boxShadow: '6px 6px 0 #1A1C2C', fontFamily: F.pressStart, fontSize: 12, padding: '16px 0' }}>
        <span className="blink" aria-hidden="true">▶</span>BUKA UNDANGAN
      </button>
    </div>
  )
}

// ---------------- 13 · Kubus 3D (auto-rotating cube; tap/swipe to turn) ----------------
export function KubusCover({ c, guest, onOpen }: CoverProps) {
  const e = primaryEvent(c)
  const resepsi = c.events[1] || e
  const [face, setFace] = useState<number | null>(null)
  const startX = useRef<number | null>(null)
  const faces = ['Nama', 'Tanggal', 'Lokasi', 'Waktu']
  const turn = (d: number) => setFace((f) => (((f ?? 0) + d) % 4 + 4) % 4)
  const face_: CSSProperties = { position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', borderRadius: 6, backfaceVisibility: 'hidden', textAlign: 'center', padding: 16, boxSizing: 'border-box' }
  return (
    <div style={{ ...fill, background: '#FFE4D6', fontFamily: F.bricolage, color: '#12343B', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '52px 24px 32px' }}>
      <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: '0.24em', textTransform: 'uppercase', color: '#C4502D' }}>Save the date</span>
      <span style={{ fontSize: 15, marginTop: 8, color: '#3A5A60' }}>Geser kubus untuk lihat detail acara</span>
      <div
        onPointerDown={(ev) => { startX.current = ev.clientX }}
        onPointerUp={(ev) => { if (startX.current !== null) { const dx = ev.clientX - startX.current; turn(Math.abs(dx) < 10 ? 1 : dx < 0 ? 1 : -1) } startX.current = null }}
        style={{ perspective: 800, marginTop: 64, width: 200, height: 200, position: 'relative', cursor: 'grab', touchAction: 'pan-y' }}
      >
        <div className="orbit" style={{ position: 'absolute', left: -50, top: -50, width: 300, height: 300, borderRadius: '50%', border: '2px dashed #E7906F', boxSizing: 'border-box' }} />
        <div className={face === null ? 'cube-auto' : ''} style={{ position: 'relative', width: 200, height: 200, transformStyle: 'preserve-3d', transition: 'transform .9s cubic-bezier(0.7,0,0.3,1)', transform: face === null ? undefined : `rotateX(-18deg) rotateY(${-90 * face}deg)` }}>
          <div style={{ ...face_, background: '#12343B', color: '#FFE4D6', transform: 'translateZ(100px)' }}>
            <span style={{ fontSize: c.bride.nickname.length > 7 ? 28 : 38, fontWeight: 800, lineHeight: 1 }}>{c.bride.nickname}</span><span style={{ fontSize: 20, color: '#F2A07B' }}>&amp;</span><span style={{ fontSize: c.groom.nickname.length > 7 ? 28 : 38, fontWeight: 800, lineHeight: 1 }}>{c.groom.nickname}</span>
          </div>
          <div style={{ ...face_, background: '#C4502D', color: '#FFFFFF', transform: 'rotateY(90deg) translateZ(100px)' }}>
            <span style={{ fontSize: 14, letterSpacing: '0.14em' }}>{dayName(e?.date).toUpperCase()}</span><span style={{ fontSize: 72, fontWeight: 800, lineHeight: 1 }}>{dayNum(e?.date)}</span><span style={{ fontSize: 14, letterSpacing: '0.14em' }}>{monthShort(e?.date)}</span>
          </div>
          <div style={{ ...face_, background: '#2F7F7A', color: '#FFFFFF', transform: 'rotateY(180deg) translateZ(100px)', gap: 6 }}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z" /><circle cx="12" cy="9" r="2.5" /></svg>
            <span style={{ fontSize: 20, fontWeight: 800 }}>{e?.venue || 'Lokasi'}</span><span style={{ fontSize: 14 }}>{(e?.address || 'menyusul').split(',').slice(-1)[0]}</span>
          </div>
          <div style={{ ...face_, background: '#F2A07B', color: '#12343B', transform: 'rotateY(270deg) translateZ(100px)', gap: 2 }}>
            <span style={{ fontSize: 14, letterSpacing: '0.14em', textTransform: 'uppercase' }}>{e?.title || 'Akad'}</span><span style={{ fontSize: 30, fontWeight: 800 }}>{e?.start?.replace(':', '.') || '—'}</span>
            <span style={{ fontSize: 14, letterSpacing: '0.14em', textTransform: 'uppercase' }}>{resepsi?.title || 'Resepsi'}</span><span style={{ fontSize: 30, fontWeight: 800 }}>{resepsi?.start?.replace(':', '.') || '—'}</span>
          </div>
          <div style={{ ...face_, background: '#E7906F', transform: 'rotateX(90deg) translateZ(100px)' }} />
        </div>
      </div>
      <div className="ground" style={{ width: 220, height: 26, borderRadius: '50%', background: '#12343B', marginTop: 64 }} />
      <div role="tablist" aria-label="Sisi kubus" style={{ display: 'flex', gap: 6, marginTop: 18 }}>
        {faces.map((f, i) => (
          <button key={f} role="tab" aria-selected={face === i} onClick={() => setFace(i)} style={{ minHeight: 36, padding: '6px 12px', borderRadius: 999, border: '2px solid #12343B', background: face === i ? '#12343B' : 'transparent', color: face === i ? '#FFE4D6' : '#12343B', fontFamily: F.bricolage, fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>{f}</button>
        ))}
      </div>
      <div style={{ marginTop: 'auto', width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, textAlign: 'center', paddingTop: 20 }}>
        <span style={{ fontSize: 14, color: '#3A5A60' }}>Kepada Yth.</span>
        <span style={{ fontSize: 20, fontWeight: 800 }}>{guest || 'Tamu Undangan'}</span>
        <button className="press" onClick={onOpen} style={{ ...btnBase, border: 0, marginTop: 16, background: '#12343B', color: '#FFE4D6', fontFamily: F.bricolage, fontSize: 16, fontWeight: 800, padding: '16px 30px', borderRadius: 14, boxShadow: '0 6px 0 #C4502D' }}>Buka undangan</button>
      </div>
    </div>
  )
}

// ---------------- 14 · Pixel Arcade (cheerful: press start → loading love → open) ----------------
function Burst({ color, style }: { color: string; style: CSSProperties }) {
  return (
    <svg className="burst" style={style} width="90" height="90" viewBox="0 0 9 9" shapeRendering="crispEdges" aria-hidden="true">
      <g fill={color}><rect x="4" y="0" width="1" height="2" /><rect x="4" y="7" width="1" height="2" /><rect x="0" y="4" width="2" height="1" /><rect x="7" y="4" width="2" height="1" /><rect x="1" y="1" width="1" height="1" /><rect x="7" y="1" width="1" height="1" /><rect x="1" y="7" width="1" height="1" /><rect x="7" y="7" width="1" height="1" /></g>
      <rect x="4" y="4" width="1" height="1" fill="#FFFFFF" />
    </svg>
  )
}
const PXH = 'M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z'
const CONFETTI = ['#FF4F9A', '#FFC93C', '#26C6DA', '#7B61FF', '#4CD964']

export function ArcadeCover({ c, guest, onOpen }: CoverProps) {
  const e = primaryEvent(c)
  const [coin, setCoin] = useState(false)
  const [pct, setPct] = useState(0)
  useEffect(() => {
    if (!coin) return
    const t = setInterval(() => setPct((p) => {
      if (p >= 100) { clearInterval(t); return 100 }
      return p + 10
    }), 90)
    return () => clearInterval(t)
  }, [coin])
  useEffect(() => { if (pct >= 100) { const t = setTimeout(onOpen, 250); return () => clearTimeout(t) } }, [pct, onOpen])
  const big = (n: string) => (n.length > 8 ? 30 : 40)
  return (
    <div style={{ ...fill, background: 'linear-gradient(#8FD8FF 0%, #C9EDFF 38%, #FFE3F1 70%, #FFF3C9 100%)', fontFamily: F.vt323, color: '#2B1B4A', imageRendering: 'pixelated' }}>
      {/* HUD */}
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 18px', fontFamily: F.silkscreen, fontSize: 12, background: '#FFFFFF', borderBottom: '4px solid #2B1B4A', zIndex: 2 }}>
        <span style={{ color: '#D9246F' }}>P1 {c.bride.nickname.toUpperCase()}</span>
        <span style={{ display: 'flex', gap: 4 }} aria-label="2 hati">{[0, 1].map((i) => <svg key={i} width="16" height="14" viewBox="0 0 7 6" shapeRendering="crispEdges" aria-hidden="true" className="heartbeat"><path d={PXH} fill="#FF4F9A" /></svg>)}</span>
        <span style={{ color: '#6C4CF5' }}>P2 {c.groom.nickname.toUpperCase()}</span>
      </div>
      {/* rainbow */}
      <svg style={{ position: 'absolute', top: 92, left: 0, width: '100%' }} height="200" viewBox="0 0 78 40" preserveAspectRatio="xMidYMin meet" shapeRendering="crispEdges" aria-hidden="true">
        {['#FF5C7A', '#FF9F43', '#FFD84D', '#4CD964', '#26C6DA', '#7B61FF'].map((col, k) => {
          const r = 36 - k * 3, ri = r - 3
          const half = (rad: number, dy: number) => (dy > rad ? 0 : Math.round(Math.sqrt(rad * rad - dy * dy)))
          const rows: string[] = []
          for (let y = 40 - r; y < 40; y += 1) {
            const dy = 40 - y, ho = half(r, dy), hi = half(ri, dy)
            rows.push(`M${39 - ho} ${y}h${ho - hi}v1h-${ho - hi}z`, `M${39 + hi} ${y}h${ho - hi}v1h-${ho - hi}z`)
          }
          return <path key={k} d={rows.join('')} fill={col} fillOpacity=".6" />
        })}
        <rect x="0" y="0" width="78" height="40" fill="none" />
      </svg>
      <Cloud style={{ position: 'absolute', top: 120, left: 0, animation: 'cloud 20s steps(60) infinite' }} />
      <Cloud style={{ position: 'absolute', top: 250, left: 0, width: 72, height: 27, animation: 'cloud 28s steps(70) infinite -14s' }} />
      {/* confetti */}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
        {Array.from({ length: 14 }, (_, i) => <span key={i} className="pt-fall" style={{ position: 'absolute', top: 40, left: `${(i * 53) % 100}%`, width: 8, height: 8, background: CONFETTI[i % 5], animationDuration: `${6 + (i % 5)}s`, animationDelay: `${(i * 0.7) % 6}s` }} />)}
      </div>
      <Burst color="#FF4F9A" style={{ position: 'absolute', top: 96, left: 22, width: 70, height: 70 }} />
      <Burst color="#FFC93C" style={{ position: 'absolute', top: 150, right: 20, width: 60, height: 60, animationDelay: '1.2s' }} />
      {/* title */}
      <div style={{ position: 'absolute', top: 120, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, textAlign: 'center', zIndex: 1 }}>
        <span style={{ fontFamily: F.silkscreen, fontSize: 13, color: '#FFFFFF', background: '#D9246F', padding: '4px 10px', border: '3px solid #2B1B4A' }}>★ LEVEL UP: MENIKAH! ★</span>
        <h1 style={{ margin: '10px 0 0', fontFamily: F.silkscreen, fontWeight: 700, fontSize: big(c.bride.nickname), lineHeight: 1.05, color: '#FFFFFF', textShadow: '4px 4px 0 #FF4F9A, -2px -2px 0 #2B1B4A, 2px -2px 0 #2B1B4A, -2px 2px 0 #2B1B4A, 2px 2px 0 #2B1B4A', textTransform: 'uppercase' }}>{c.bride.nickname}</h1>
        <svg width="28" height="24" viewBox="0 0 7 6" shapeRendering="crispEdges" aria-hidden="true" className="heartbeat"><path d={PXH} fill="#FF4F9A" /></svg>
        <p style={{ margin: 0, fontFamily: F.silkscreen, fontWeight: 700, fontSize: big(c.groom.nickname), lineHeight: 1.05, color: '#FFFFFF', textShadow: '4px 4px 0 #6C4CF5, -2px -2px 0 #2B1B4A, 2px -2px 0 #2B1B4A, -2px 2px 0 #2B1B4A, 2px 2px 0 #2B1B4A', textTransform: 'uppercase' }}>{c.groom.nickname}</p>
        <span style={{ fontSize: 24, marginTop: 6, background: '#FFFFFF', border: '3px solid #2B1B4A', padding: '2px 12px' }}>{dotDate(e?.date, '.')} · {(e?.venue || 'Segera').toUpperCase()}</span>
      </div>
      {/* chapel + couple */}
      <svg style={{ position: 'absolute', top: 402, left: '50%', marginLeft: -66 }} width="132" height="132" viewBox="0 0 22 22" shapeRendering="crispEdges" aria-hidden="true">
        <path d="M9 0h1v1h1V0h1v1h1v1h-1v1h-1v1h-1V3H9V2H8V1h1z" fill="#FF4F9A" className="heartbeat" />
        <path d="M11 4l7 6H4z" fill="#FF8CC6" /><rect x="5" y="10" width="12" height="12" fill="#FFFFFF" /><rect x="5" y="10" width="12" height="1" fill="#2B1B4A" fillOpacity=".25" />
        <rect x="9" y="15" width="4" height="7" fill="#FF4F9A" /><path d="M10 12h1v1h-1zM11 12h1v1h-1z" fill="#FF4F9A" /><rect x="7" y="13" width="1" height="2" fill="#26C6DA" /><rect x="14" y="13" width="1" height="2" fill="#26C6DA" />
      </svg>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 466, display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 96, zIndex: 1 }}>
        <Sprite rows={BRIDE} w={46} h={64} className="px-bob" />
        <Sprite rows={GROOM} w={46} h={64} className="px-bob d2" />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 528, height: 14, background: '#4CD964', borderTop: '4px solid #2B1B4A', borderBottom: '4px solid #2B1B4A' }} />
      {/* loading + guest */}
      <div style={{ position: 'absolute', left: 20, right: 20, top: 566, display: 'flex', flexDirection: 'column', gap: 8, background: '#FFFFFF', border: '4px solid #2B1B4A', boxShadow: '6px 6px 0 #FF8CC6', padding: '12px 14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: F.silkscreen, fontSize: 11, color: '#54467F' }}><span>LOADING CINTA</span><span>{coin ? pct : 0}%</span></div>
        <div style={{ height: 16, border: '3px solid #2B1B4A', padding: 2 }}><div style={{ height: 16, width: `${coin ? pct : 0}%`, background: 'repeating-linear-gradient(90deg,#FF4F9A 0 12px,#FFC93C 12px 24px)', transition: 'width .09s steps(1)' }} /></div>
        <span style={{ fontSize: 22 }}>PEMAIN TAMU: <b style={{ color: '#D9246F', fontWeight: 400 }}>{guest || 'Tamu Undangan'}</b></span>
      </div>
      <button className="press" onClick={() => setCoin(true)} disabled={coin} style={{ ...btnBase, position: 'absolute', left: 20, right: 20, top: 728, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, background: '#FFC93C', color: '#2B1B4A', border: '4px solid #2B1B4A', boxShadow: '6px 6px 0 #2B1B4A', fontFamily: F.silkscreen, fontWeight: 700, fontSize: 15, padding: '14px 0' }}>
        {coin ? 'LOADING…' : <>TEKAN START <span className="blink" aria-hidden="true">▶</span> BUKA</>}
      </button>
    </div>
  )
}
