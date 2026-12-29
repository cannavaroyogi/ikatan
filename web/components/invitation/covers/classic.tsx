'use client'
import type { CSSProperties } from 'react'
import { F } from '@/lib/fonts'
import { dotDate, javaneseDate, longDate, monthShort, dayNum, dayName, primaryEvent, romanDate, timeRange } from '@/lib/format'
import type { CoverProps } from './types'

const fill: CSSProperties = { position: 'relative', width: '100%', height: '100%', minHeight: 640, boxSizing: 'border-box', overflow: 'hidden' }
const center: CSSProperties = { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }
const btnBase: CSSProperties = { border: 0, cursor: 'pointer', fontSize: 15, minHeight: 48, textDecoration: 'none' }

export function GuestFor({ guest, label = 'Kepada Yth.', labelColor, nameStyle }: { guest: string | null; label?: string; labelColor?: string; nameStyle?: CSSProperties }) {
  return (
    <>
      <span style={{ fontSize: 13, color: labelColor }}>{label}</span>
      <span style={{ fontSize: 18, fontWeight: 600, ...nameStyle }}>{guest || 'Tamu Undangan'}</span>
    </>
  )
}

function Leaves({ style }: { style: CSSProperties }) {
  return (
    <svg className="sway" style={style} width="200" height="220" viewBox="0 0 200 220" fill="none" stroke="#7F9A84" strokeWidth="1.4" aria-hidden="true">
      <path d="M20 10c40 40 70 90 80 200" /><path d="M40 40c-20 0-30-15-30-15s20-10 35 5" /><path d="M55 70c-25 5-40-10-40-10s25-15 45 0" />
      <path d="M70 105c-25 8-45-5-45-5s25-20 50-5" /><path d="M45 40c5-20 25-25 25-25s5 25-15 35" /><path d="M62 72c10-20 32-20 32-20s-2 25-25 30" />
      <path d="M78 108c12-18 34-16 34-16s-5 24-28 26" />
    </svg>
  )
}

export function SageCover({ c, guest, onOpen }: CoverProps) {
  const e = primaryEvent(c)
  return (
    <div style={{ ...fill, ...center, background: '#F3F1EA', fontFamily: F.jakarta, color: '#2F4A3A', padding: '40px 32px', gap: 14 }}>
      <Leaves style={{ position: 'absolute', top: -10, left: -20 }} />
      <Leaves style={{ position: 'absolute', bottom: -10, right: -20, transform: 'rotate(180deg)' }} />
      <span className="rise" style={{ fontSize: 12, letterSpacing: '0.28em', textTransform: 'uppercase', color: '#5C7565' }}>The Wedding of</span>
      <h1 className="rise d1" style={{ margin: 0, fontFamily: F.cormorant, fontWeight: 500, fontStyle: 'italic', fontSize: 62, lineHeight: 1 }}>{c.bride.nickname}</h1>
      <span className="rise d2" style={{ fontFamily: F.cormorant, fontSize: 30, color: '#8A6D3B' }}>&amp;</span>
      <p className="rise d2" style={{ margin: 0, fontFamily: F.cormorant, fontWeight: 500, fontStyle: 'italic', fontSize: 62, lineHeight: 1 }}>{c.groom.nickname}</p>
      <div className="rise d3" style={{ width: 60, height: 1, background: '#8A6D3B', margin: '10px 0' }} />
      <span className="rise d3" style={{ fontSize: 15, fontWeight: 600 }}>{dayName(e?.date)} · {dotDate(e?.date)}</span>
      <div className="rise d4" style={{ marginTop: 28, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <GuestFor guest={guest} labelColor="#5C7565" />
      </div>
      <button className="rise d4 press" onClick={onOpen} style={{ ...btnBase, marginTop: 18, background: '#2F4A3A', color: '#FFFFFF', fontWeight: 600, padding: '15px 30px', borderRadius: 999, fontFamily: F.jakarta }}>Buka undangan</button>
    </div>
  )
}

function Kawung({ flip }: { flip?: boolean }) {
  return (
    <svg style={{ position: 'absolute', left: 0, right: 0, width: '100%', [flip ? 'bottom' : 'top']: 0, transform: flip ? 'rotate(180deg)' : undefined }} height="80" viewBox="0 0 390 80" preserveAspectRatio="xMidYMin slice" fill="none" stroke="#C9A45C" strokeWidth="1.2" aria-hidden="true">
      <g>{Array.from({ length: 10 }, (_, i) => (<g key={i}><ellipse cx={20 + i * 40} cy="20" rx="14" ry="7" /><ellipse cx={20 + i * 40} cy="20" rx="7" ry="14" /></g>))}</g>
      <path d="M0 48h390M0 54h390" />
    </svg>
  )
}

export function JawaCover({ c, guest, onOpen }: CoverProps) {
  const e = primaryEvent(c)
  return (
    <div style={{ ...fill, ...center, background: '#3B2416', fontFamily: F.marcellus, color: '#F3E3C3', padding: '110px 32px', gap: 12 }}>
      <Kawung />
      <Kawung flip />
      <svg className="rise float-slow" width="110" height="130" viewBox="0 0 110 130" fill="none" stroke="#C9A45C" strokeWidth="1.4" aria-hidden="true"><path d="M55 4C30 40 8 75 8 110h94C102 75 80 40 55 4z" /><path d="M55 24C38 52 24 78 24 102h62C86 78 72 52 55 24z" /><path d="M55 50v52M40 80l15 12 15-12M44 66l11 9 11-9" /><path d="M2 118h106M8 126h94" /></svg>
      <span className="rise d1" style={{ fontSize: 13, letterSpacing: '0.24em', textTransform: 'uppercase', color: '#C9A45C', marginTop: 8 }}>Pawiwahan</span>
      <h1 className="rise d2" style={{ margin: 0, fontFamily: F.greatVibes, fontWeight: 400, fontSize: 60, lineHeight: 1.05 }}>{c.bride.nickname} &amp; {c.groom.nickname}</h1>
      <span className="rise d3" style={{ fontSize: 15, letterSpacing: '0.06em' }}>{javaneseDate(e?.date)}</span>
      <div className="rise d4" style={{ marginTop: 26, padding: '16px 22px', border: '1px solid #8A6A3A', borderRadius: 4, display: 'flex', flexDirection: 'column', gap: 4, width: '100%', maxWidth: 340, boxSizing: 'border-box' }}>
        <GuestFor guest={guest} label="Katur dhumateng" labelColor="#CBB58E" nameStyle={{ fontWeight: 400 }} />
      </div>
      <button className="rise d4 press" onClick={onOpen} style={{ ...btnBase, marginTop: 14, background: '#C9A45C', color: '#2A190E', padding: '15px 30px', borderRadius: 4, letterSpacing: '0.06em', fontFamily: F.marcellus }}>Buka undangan</button>
    </div>
  )
}

export function MonokromCover({ c, guest, onOpen }: CoverProps) {
  const e = primaryEvent(c)
  const big: CSSProperties = { margin: 0, fontSize: 'clamp(64px, 26vw, 104px)', fontWeight: 800, lineHeight: 0.88, letterSpacing: '-0.05em', wordBreak: 'break-word' }
  return (
    <div style={{ ...fill, background: '#FFFFFF', fontFamily: F.interTight, color: '#111111', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '44px 32px 40px' }}>
      <div className="rise" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 500, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
        <span>{c.bride.nickname.charAt(0)} / {c.groom.nickname.charAt(0)}</span><span>{dotDate(e?.date, '.')}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span className="rise d1" style={{ fontSize: 13, fontWeight: 500, letterSpacing: '0.16em', textTransform: 'uppercase', marginBottom: 18 }}>We&apos;re getting married</span>
        <h1 className="slide-in d1" style={big}>{c.bride.nickname}</h1>
        <span className="rise d2" style={{ fontSize: 56, fontWeight: 300, lineHeight: 1, margin: '6px 0' }}>+</span>
        <p className="slide-in d2" style={big}>{c.groom.nickname}</p>
      </div>
      <div className="rise d3" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
        <div style={{ height: 1, background: '#111111' }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16, fontSize: 14, lineHeight: 1.5 }}>
          <span><b style={{ fontWeight: 500, display: 'block', fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#555555' }}>Untuk</b>{guest || 'Tamu Undangan'}</span>
          <span><b style={{ fontWeight: 500, display: 'block', fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#555555' }}>Lokasi</b>{e?.venue || 'Menyusul'}</span>
        </div>
        <button className="press" onClick={onOpen} style={{ ...btnBase, display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#111111', color: '#FFFFFF', fontWeight: 500, padding: '18px 22px', fontFamily: F.interTight }}>
          Buka undangan<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
      </div>
    </div>
  )
}

function Flowers({ style }: { style: CSSProperties }) {
  return (
    <svg className="sway" style={style} width="240" height="220" viewBox="0 0 240 220" aria-hidden="true">
      <circle cx="150" cy="80" r="46" fill="#F2C1C3" /><circle cx="150" cy="80" r="30" fill="#EBA9AE" /><circle cx="150" cy="80" r="14" fill="#DC8D94" />
      <circle cx="80" cy="50" r="30" fill="#F7D6D3" /><circle cx="80" cy="50" r="16" fill="#F0BDB9" /><circle cx="200" cy="160" r="26" fill="#F7D6D3" /><circle cx="200" cy="160" r="12" fill="#EBA9AE" />
      <path d="M95 120c20-30 50-20 60 0c-20 15-45 15-60 0z" fill="#B7C9A8" /><path d="M180 30c25-10 45 5 45 20c-20 5-40 0-45-20z" fill="#A9BD99" /><path d="M60 95c-5-25 15-40 30-38c0 20-12 35-30 38z" fill="#B7C9A8" />
    </svg>
  )
}

export function BlushCover({ c, guest, onOpen }: CoverProps) {
  const e = primaryEvent(c)
  return (
    <div style={{ ...fill, ...center, background: '#FBEDEA', fontFamily: F.lora, color: '#6E3B43', padding: '40px 28px' }}>
      <Flowers style={{ position: 'absolute', top: -30, right: -40 }} />
      <Flowers style={{ position: 'absolute', bottom: -30, left: -40, transform: 'rotate(180deg)' }} />
      <div className="rise" style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, background: 'rgba(255,255,255,0.72)', backdropFilter: 'blur(2px)', borderRadius: '200px 200px 24px 24px', padding: '70px 28px 36px', width: '100%', maxWidth: 340, boxSizing: 'border-box' }}>
        <span style={{ fontSize: 13, letterSpacing: '0.2em', textTransform: 'uppercase' }}>Save the date</span>
        <h1 style={{ margin: 0, fontFamily: F.pinyon, fontWeight: 400, fontSize: 60, lineHeight: 1.1, color: '#A34D5A' }}>{c.bride.nickname}</h1>
        <span style={{ fontSize: 18 }}>dan</span>
        <p style={{ margin: 0, fontFamily: F.pinyon, fontWeight: 400, fontSize: 60, lineHeight: 1.1, color: '#A34D5A' }}>{c.groom.nickname}</p>
        <span style={{ fontSize: 15, fontWeight: 600, marginTop: 6 }}>{longDate(e?.date).split(', ')[1]}</span>
        <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 4 }}><GuestFor guest={guest} nameStyle={{ fontSize: 17 }} /></div>
        <button className="press" onClick={onOpen} style={{ ...btnBase, marginTop: 16, background: '#A34D5A', color: '#FFFFFF', padding: '14px 30px', borderRadius: 999, fontFamily: F.lora }}>Buka undangan</button>
      </div>
    </div>
  )
}

export function RoyalCover({ c, guest, onOpen }: CoverProps) {
  const e = primaryEvent(c)
  return (
    <div style={{ ...fill, background: '#14213D', padding: 20, fontFamily: F.cinzel, color: '#F1E6CF' }}>
      <div style={{ height: '100%', boxSizing: 'border-box', border: '1px solid #D4AF6A', padding: 8 }}>
        <div className="shimmer-border" style={{ ...center, height: '100%', boxSizing: 'border-box', border: '2px solid #D4AF6A', padding: '40px 20px', gap: 12 }}>
          <svg className="rise" width="160" height="60" viewBox="0 0 160 60" fill="none" stroke="#D4AF6A" strokeWidth="1.3" aria-hidden="true"><path d="M80 4l10 26H70z" /><path d="M80 14v40" /><path d="M10 54h140" /><path d="M30 54l20-20h60l20 20" /><path d="M50 34l10-12h40l10 12" /><circle cx="80" cy="30" r="3" fill="#D4AF6A" /></svg>
          <span className="rise d1" style={{ fontSize: 12, letterSpacing: '0.34em', color: '#D4AF6A' }}>The Royal Wedding</span>
          <h1 className="rise d2" style={{ margin: 0, fontWeight: 600, fontSize: 'clamp(34px, 11vw, 46px)', lineHeight: 1.1, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{c.bride.nickname}</h1>
          <span className="rise d2" style={{ fontFamily: F.cormorant, fontSize: 26, color: '#D4AF6A' }}>&amp;</span>
          <p className="rise d2" style={{ margin: 0, fontWeight: 600, fontSize: 'clamp(34px, 11vw, 46px)', lineHeight: 1.1, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{c.groom.nickname}</p>
          <div className="rise d3" style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10, fontSize: 13, letterSpacing: '0.1em' }}>
            <span style={{ width: 18, height: 1, background: '#D4AF6A' }} />{romanDate(e?.date)}<span style={{ width: 18, height: 1, background: '#D4AF6A' }} />
          </div>
          <div className="rise d4" style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 22, fontFamily: F.cormorant }}>
            <GuestFor guest={guest} labelColor="#C9BFA9" nameStyle={{ fontSize: 21, fontWeight: 500 }} />
          </div>
          <button className="rise d4 press" onClick={onOpen} style={{ ...btnBase, marginTop: 16, background: '#D4AF6A', color: '#14213D', fontSize: 13, letterSpacing: '0.16em', fontWeight: 600, padding: '15px 28px', fontFamily: F.cinzel }}>BUKA UNDANGAN</button>
        </div>
      </div>
    </div>
  )
}

export function RusticCover({ c, guest, onOpen }: CoverProps) {
  const e = primaryEvent(c)
  return (
    <div style={{ ...fill, background: '#D6B994', fontFamily: F.josefin, color: '#3E2A1C', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '36px 26px' }}>
      <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%' }} height="200" viewBox="0 0 390 200" preserveAspectRatio="none" fill="none" aria-hidden="true"><path className="dash-move" d="M-10 120C80 90 140 160 200 110S330 60 400 100" stroke="#8C6A48" strokeWidth="2" strokeDasharray="6 4" /></svg>
      <div className="drop-in" style={{ position: 'relative', width: '100%', maxWidth: 340, background: '#FAF4EA', borderRadius: 6, boxShadow: '0 12px 30px rgba(62,42,28,0.25)', padding: '56px 24px 40px', transform: 'rotate(-1.5deg)', ...center, gap: 10 }}>
        <div style={{ position: 'absolute', top: -14, width: 90, height: 28, background: 'rgba(214,185,148,0.85)' }} />
        <svg width="90" height="50" viewBox="0 0 90 50" fill="none" stroke="#6E7F4E" strokeWidth="1.6" aria-hidden="true"><path d="M45 48V8" /><path d="M45 16c-10-2-16-10-16-10s10-2 16 6" /><path d="M45 16c10-2 16-10 16-10s-10-2-16 6" /><path d="M45 28c-12-2-20-12-20-12s12-2 20 8" /><path d="M45 28c12-2 20-12 20-12s-12-2-20 8" /></svg>
        <span style={{ fontSize: 13, letterSpacing: '0.22em', textTransform: 'uppercase' }}>Bersama keluarga, kami</span>
        <h1 style={{ margin: 0, fontFamily: F.caveat, fontWeight: 600, fontSize: 64, lineHeight: 0.95, color: '#5A3A22' }}>{c.bride.nickname} &amp; {c.groom.nickname}</h1>
        <span style={{ fontSize: 13, letterSpacing: '0.22em', textTransform: 'uppercase' }}>akan menikah</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, margin: '14px 0', fontWeight: 600 }}>
          <span style={{ fontSize: 13, letterSpacing: '0.1em', padding: '6px 0', borderTop: '1px solid #3E2A1C', borderBottom: '1px solid #3E2A1C' }}>{dayName(e?.date).toUpperCase()}</span>
          <span style={{ fontFamily: F.caveat, fontSize: 54, lineHeight: 1 }}>{dayNum(e?.date)}</span>
          <span style={{ fontSize: 13, letterSpacing: '0.1em', padding: '6px 0', borderTop: '1px solid #3E2A1C', borderBottom: '1px solid #3E2A1C' }}>{monthShort(e?.date)}</span>
        </div>
        <span style={{ fontSize: 14 }}>Untuk: <b>{guest || 'Tamu Undangan'}</b></span>
        <button className="press" onClick={onOpen} style={{ ...btnBase, marginTop: 14, background: '#5A3A22', color: '#FAF4EA', fontWeight: 600, padding: '14px 28px', borderRadius: 4, fontFamily: F.josefin }}>Buka undangan</button>
      </div>
    </div>
  )
}

function Palm({ style }: { style: CSSProperties }) {
  return (
    <svg className="sway" style={style} width="260" height="300" viewBox="0 0 260 300" aria-hidden="true">
      <path d="M30 280C40 180 90 90 220 30C200 120 140 220 30 280z" fill="#1F6B5C" /><path d="M30 280C80 200 140 120 220 30" stroke="#0F4C4A" strokeWidth="3" fill="none" />
      <path d="M70 230l-40-30M100 190l-50-25M130 150l-45-35M160 110l-30-45M95 200l40 5M125 160l45 0M155 120l40-10" stroke="#0F4C4A" strokeWidth="3" />
      <path d="M0 200C30 120 100 80 160 90C120 150 60 190 0 200z" fill="#2D8270" />
    </svg>
  )
}

export function BaliCover({ c, guest, onOpen }: CoverProps) {
  const e = primaryEvent(c)
  return (
    <div style={{ ...fill, ...center, background: '#0F4C4A', fontFamily: F.manrope, color: '#F4F1E6', padding: '40px 34px', gap: 12 }}>
      <Palm style={{ position: 'absolute', top: -40, left: -60 }} />
      <Palm style={{ position: 'absolute', bottom: -40, right: -60, transform: 'rotate(180deg)' }} />
      <svg className="spin-slow" width="70" height="70" viewBox="0 0 70 70" aria-hidden="true"><g fill="#FBF6EC">{[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cx="35" cy="17" rx="9" ry="16" transform={`rotate(${r} 35 35)`} />)}</g><circle cx="35" cy="35" r="7" fill="#F3C25B" /></svg>
      <span className="rise d1" style={{ fontSize: 12, letterSpacing: '0.26em', textTransform: 'uppercase', color: '#BFE0D4' }}>Island wedding</span>
      <h1 className="rise d2" style={{ margin: 0, fontFamily: F.dmSerif, fontWeight: 400, fontSize: 58, lineHeight: 1 }}>{c.bride.nickname}</h1>
      <span className="rise d2" style={{ fontFamily: F.dmSerif, fontStyle: 'italic', fontSize: 26, color: '#F3C25B' }}>&amp;</span>
      <p className="rise d2" style={{ margin: 0, fontFamily: F.dmSerif, fontWeight: 400, fontSize: 58, lineHeight: 1 }}>{c.groom.nickname}</p>
      <span className="rise d3" style={{ fontSize: 15, fontWeight: 600, marginTop: 6, position: 'relative' }}>{longDate(e?.date).split(', ')[1]}{e?.venue ? ' · ' + e.venue : ''}</span>
      <div className="rise d4" style={{ marginTop: 24, padding: '16px 20px', borderRadius: 16, background: 'rgba(251,246,236,0.1)', width: '100%', maxWidth: 340, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 4, position: 'relative' }}>
        <GuestFor guest={guest} labelColor="#BFE0D4" />
      </div>
      <button className="rise d4 press" onClick={onOpen} style={{ ...btnBase, marginTop: 14, background: '#F3C25B', color: '#0F3130', fontWeight: 600, padding: '15px 30px', borderRadius: 999, fontFamily: F.manrope, position: 'relative' }}>Buka undangan</button>
    </div>
  )
}

export function IslamiCover({ c, guest, onOpen }: CoverProps) {
  const e = primaryEvent(c)
  return (
    <div style={{ ...fill, background: '#0E5A43', padding: 26, fontFamily: F.lato, color: '#0E4535' }}>
      <div className="rise" style={{ ...center, height: '100%', boxSizing: 'border-box', background: '#F7F3EA', borderRadius: '170px 170px 12px 12px', border: '2px solid #C8A96A', outline: '6px solid #F7F3EA', outlineOffset: -12, padding: '60px 24px 36px', gap: 10 }}>
        <svg className="spin-slow" width="64" height="64" viewBox="0 0 64 64" fill="none" stroke="#C8A96A" strokeWidth="1.5" aria-hidden="true"><rect x="14" y="14" width="36" height="36" /><rect x="14" y="14" width="36" height="36" transform="rotate(45 32 32)" /><circle cx="32" cy="32" r="8" /></svg>
        <span style={{ fontFamily: F.amiri, fontStyle: 'italic', fontSize: 17, color: '#6B5A36' }}>Bismillahirrahmanirrahim</span>
        <span style={{ fontSize: 12, letterSpacing: '0.24em', textTransform: 'uppercase', marginTop: 8 }}>Walimatul ‘Ursy</span>
        <h1 style={{ margin: 0, fontFamily: F.amiri, fontWeight: 700, fontSize: 54, lineHeight: 1.05 }}>{c.bride.nickname}</h1>
        <span style={{ fontFamily: F.amiri, fontSize: 22, color: '#8A6D33' }}>&amp;</span>
        <p style={{ margin: 0, fontFamily: F.amiri, fontWeight: 700, fontSize: 54, lineHeight: 1.05 }}>{c.groom.nickname}</p>
        <span style={{ fontSize: 14, fontWeight: 700, marginTop: 6 }}>{longDate(e?.date)}</span>
        <span style={{ fontSize: 13, color: '#3F5E52' }}>{e?.title} {timeRange(e)}</span>
        <div style={{ width: '100%', height: 1, background: '#DCCCA6', margin: '14px 0 6px' }} />
        <GuestFor guest={guest} labelColor="#3F5E52" nameStyle={{ fontSize: 17, fontWeight: 700 }} />
        <button className="press" onClick={onOpen} style={{ ...btnBase, marginTop: 14, background: '#0E5A43', color: '#F7F3EA', fontWeight: 700, padding: '14px 30px', borderRadius: 999, fontFamily: F.lato }}>Buka undangan</button>
      </div>
    </div>
  )
}

export function TerracottaCover({ c, guest, onOpen }: CoverProps) {
  const e = primaryEvent(c)
  return (
    <div style={{ ...fill, background: '#F1E4D3', fontFamily: F.workSans, color: '#4A2418', display: 'flex', flexDirection: 'column', padding: '40px 32px' }}>
      <svg style={{ position: 'absolute', top: -80, right: 0 }} width="390" height="400" viewBox="0 0 390 400" aria-hidden="true">
        <path className="grow-up" d="M230 400V250a80 80 0 0 1 160 0v150z" fill="#B8553A" /><path className="grow-up d1" d="M290 400V290a50 50 0 0 1 100 0v110z" fill="#E09A6B" />
        <circle className="sun" cx="120" cy="120" r="56" fill="#E5B66F" /><path className="grow-up d2" d="M0 400V320a60 60 0 0 1 120 0v80z" fill="#D9C2A5" />
      </svg>
      <div style={{ marginTop: 'auto', position: 'relative', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span className="rise" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.24em', textTransform: 'uppercase', color: '#8E3F2A' }}>Join us to celebrate</span>
        <h1 className="rise d1" style={{ margin: 0, fontFamily: F.fraunces, fontWeight: 400, fontSize: 'clamp(56px, 19vw, 76px)', lineHeight: 0.95, letterSpacing: '-0.02em' }}>{c.bride.nickname} <i style={{ color: '#B8553A' }}>&amp;</i><br />{c.groom.nickname}</h1>
        <div className="rise d2" style={{ display: 'flex', gap: 20, marginTop: 14, fontSize: 14, lineHeight: 1.5 }}>
          <span><b style={{ display: 'block', fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#8E3F2A' }}>Tanggal</b>{dayName(e?.date).slice(0, 3)}, {dotDate(e?.date, '.')}</span>
          <span><b style={{ display: 'block', fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#8E3F2A' }}>Tempat</b>{e?.venue || 'Menyusul'}</span>
        </div>
        <div className="rise d3" style={{ marginTop: 18, paddingTop: 18, borderTop: '1px solid #C9A88A', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <GuestFor guest={guest} labelColor="#6E4434" nameStyle={{ fontFamily: F.fraunces, fontSize: 22, fontWeight: 400 }} />
        </div>
        <button className="rise d4 press" onClick={onOpen} style={{ ...btnBase, marginTop: 18, background: '#B8553A', color: '#FFFFFF', fontWeight: 600, padding: 16, borderRadius: 999, fontFamily: F.workSans }}>Buka undangan</button>
      </div>
    </div>
  )
}

const STARS = [[40, 60, 1.5], [120, 30, 1], [330, 80, 1.5], [270, 150, 1], [60, 200, 1], [350, 260, 1.5], [25, 420, 1], [370, 480, 1], [50, 650, 1.5], [340, 700, 1], [200, 800, 1], [110, 760, 1.5], [290, 790, 1], [180, 120, 1], [300, 380, 1]]

export function CelestialCover({ c, guest, onOpen }: CoverProps) {
  const e = primaryEvent(c)
  return (
    <div style={{ ...fill, ...center, background: 'radial-gradient(ellipse at 50% 30%, #18204A 0%, #0B1026 65%)', fontFamily: F.outfit, color: '#E6EAF5', padding: '40px 34px', gap: 12 }}>
      <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <g fill="#E9D8A6">{STARS.map(([x, y, r], i) => <circle key={i} className="twinkle" style={{ animationDelay: `${(i % 5) * 0.6}s` }} cx={x} cy={y} r={r} />)}</g>
        <g stroke="#E9D8A6" strokeWidth="1"><path className="twinkle" d="M300 40v16M292 48h16" /><path className="twinkle" style={{ animationDelay: '1s' }} d="M70 120v12M64 126h12" /><path d="M330 600v14M323 607h14" /><path className="twinkle" style={{ animationDelay: '.5s' }} d="M60 560v10M55 565h10" /></g>
        <path d="M40 760c60-30 100-20 150 10s110 20 170-10" stroke="#2A3360" fill="none" />
        <line className="shooting" x1="300" y1="100" x2="340" y2="80" stroke="#E9D8A6" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <svg className="float-slow" width="84" height="84" viewBox="0 0 84 84" aria-hidden="true"><path d="M56 10a34 34 0 1 0 18 54A28 28 0 1 1 56 10z" fill="#E9D8A6" /></svg>
      <span className="rise d1" style={{ fontSize: 12, fontWeight: 500, letterSpacing: '0.3em', textTransform: 'uppercase', color: '#A9B3D6', marginTop: 6 }}>Under the same stars</span>
      <h1 className="rise d2" style={{ margin: 0, fontFamily: F.italiana, fontWeight: 400, fontSize: 64, lineHeight: 1 }}>{c.bride.nickname}</h1>
      <span className="rise d2" style={{ fontFamily: F.italiana, fontSize: 28, color: '#E9D8A6' }}>&amp;</span>
      <p className="rise d2" style={{ margin: 0, fontFamily: F.italiana, fontWeight: 400, fontSize: 64, lineHeight: 1 }}>{c.groom.nickname}</p>
      <span className="rise d3" style={{ fontSize: 15, fontWeight: 300, letterSpacing: '0.12em', marginTop: 6 }}>{dotDate(e?.date)} — {e?.start?.replace(':', '.')} {e?.timezone}</span>
      <div className="rise d4" style={{ marginTop: 24, padding: '16px 20px', border: '1px solid #2E3870', borderRadius: 16, width: '100%', maxWidth: 340, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 4, position: 'relative' }}>
        <GuestFor guest={guest} labelColor="#A9B3D6" nameStyle={{ fontWeight: 500 }} />
      </div>
      <button className="rise d4 press" onClick={onOpen} style={{ ...btnBase, marginTop: 14, background: '#E9D8A6', color: '#0B1026', fontWeight: 500, padding: '15px 30px', borderRadius: 999, fontFamily: F.outfit, position: 'relative' }}>Buka undangan</button>
    </div>
  )
}
