'use client'
import type { CSSProperties } from 'react'
import { F } from '@/lib/fonts'
import { dotDate, longDate, primaryEvent } from '@/lib/format'
import { THEME_MAP } from '../themes'
import { PhotoBox } from '../photo'
import type { CoverProps } from './types'

const fill: CSSProperties = { position: 'relative', width: '100%', height: '100%', minHeight: 640, boxSizing: 'border-box', overflow: 'hidden' }
const btnBase: CSSProperties = { cursor: 'pointer', minHeight: 48, textDecoration: 'none', fontFamily: 'inherit' }
/** Photo covers keep a phone-width column; wider screens get a blurred copy of the photo behind it. */
function Column({ bg, photo, children }: { bg: string; photo?: string; children: React.ReactNode }) {
  return (
    <div style={{ ...fill, background: bg }}>
      {photo && <img src={photo} alt="" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(28px) brightness(0.7)', transform: 'scale(1.15)' }} />}
      <div style={{ position: 'relative', height: '100%', maxWidth: 480, margin: '0 auto', boxShadow: '0 0 60px rgba(0,0,0,0.35)' }}>{children}</div>
    </div>
  )
}

const nameSize = (c: CoverProps['c'], big: number, small: number) => ((c.bride.nickname + c.groom.nickname).length > 13 ? small : big)

/** 16 · Abu Foto Elegan — full-bleed photo, dark band at the bottom. */
export function AbuCover({ c, guest, onOpen }: CoverProps) {
  const t = THEME_MAP.abu
  const e = primaryEvent(c)
  return (
    <Column bg={t.photoFallback!} photo={c.cover_photo}>
    <div style={{ ...fill, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', color: '#FFFFFF', fontFamily: F.montserrat, background: t.photoFallback }}>
      <PhotoBox t={t} src={c.cover_photo} priority alt={`Foto ${c.bride.nickname} & ${c.groom.nickname}`} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(45,45,43,0) 28%, rgba(45,45,43,0.62) 50%, rgba(45,45,43,0.88) 100%)' }} />
      <div style={{ position: 'relative', padding: '0 28px 56px', display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 520 }}>
        <span className="rise" style={{ fontSize: 11, letterSpacing: '0.32em', textTransform: 'uppercase' }}>The Wedding of</span>
        <h1 className="rise d1" style={{ margin: 0, fontFamily: F.playfair, fontWeight: 500, fontSize: nameSize(c, 56, 44), lineHeight: 1, overflowWrap: 'anywhere' }}>{c.bride.nickname} &amp;<br />{c.groom.nickname}</h1>
        <span className="rise d2" style={{ fontSize: 13, letterSpacing: '0.12em', textTransform: 'uppercase' }}>{longDate(e?.date)}</span>
        <div className="rise d3" style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: 12, color: '#E2DFD8' }}>Kepada Yth. Bapak/Ibu/Saudara/i</span>
          <span style={{ fontFamily: F.playfair, fontSize: 22 }}>{guest || 'Tamu Undangan'}</span>
        </div>
        <button className="rise d4 press" onClick={onOpen} style={{ ...btnBase, alignSelf: 'flex-start', marginTop: 14, border: 0, background: '#F4F2ED', color: '#2D2D2B', fontSize: 13, fontWeight: 600, letterSpacing: '0.08em', padding: '14px 24px', borderRadius: 4 }}>BUKA UNDANGAN</button>
      </div>
    </div>
    </Column>
  )
}

function Branch({ style }: { style: CSSProperties }) {
  return (
    <svg style={style} width="200" height="240" viewBox="0 0 200 240" fill="#3B3833" opacity="0.12" aria-hidden="true">
      <path d="M10 0c60 50 100 120 110 240h-6C106 124 68 56 6 6z" />
      <path d="M40 40c-30-4-40-26-40-26s30-6 46 14zM60 70c-32 2-48-18-48-18s32-12 54 6zM78 104c-32 6-52-12-52-12s34-16 58 2zM92 142c-32 8-54-8-54-8s34-20 60-2zM46 36c4-30 30-36 30-36s4 32-24 42zM66 66c10-30 38-32 38-32s-2 32-32 38zM84 100c12-28 42-26 42-26s-6 32-36 32z" />
    </svg>
  )
}

/** 17 · Ivory Arch Foto — arch-framed portrait, script names, swaying branches. */
export function IvoryCover({ c, guest, onOpen }: CoverProps) {
  const t = THEME_MAP.ivory
  const e = primaryEvent(c)
  const ini = `${(c.bride.nickname || 'A')[0]} · ${(c.groom.nickname || 'B')[0]}`.toUpperCase()
  return (
    <div style={{ ...fill, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', background: '#F2EEE6', fontFamily: F.jost, color: '#3B3833', padding: '44px 30px 36px' }}>
      <Branch style={{ position: 'absolute', top: -20, left: -30, transformOrigin: '0 0', animation: 'sway 7s ease-in-out infinite' }} />
      <Branch style={{ position: 'absolute', bottom: -20, right: -30, transform: 'scale(-1,-1)' }} />
      <span className="rise" style={{ fontFamily: F.bodoni, fontSize: 24, letterSpacing: '0.3em' }}>{ini}</span>
      <span className="rise d1" style={{ fontSize: 11, letterSpacing: '0.34em', marginTop: 10, color: '#5F5A52' }}>THE WEDDING OF</span>
      <div className="rise d1" style={{ position: 'relative', marginTop: 26 }}>
        <div aria-hidden="true" style={{ position: 'absolute', inset: -10, borderRadius: '140px 140px 10px 10px', border: '1px solid #B8AF9F' }} />
        <div className="photo-arch" style={{ width: 'min(250px, 62vw)', aspectRatio: '25 / 34', maxHeight: '42dvh', borderRadius: '125px 125px 6px 6px', overflow: 'hidden' }}>
          <PhotoBox t={t} src={c.cover_photo} priority alt={`Foto ${c.bride.nickname} & ${c.groom.nickname}`} style={{ width: '100%', height: '100%' }} />
        </div>
      </div>
      <h1 className="rise d2" style={{ margin: '24px 0 0', fontFamily: F.delafield, fontWeight: 400, fontSize: nameSize(c, 64, 50), lineHeight: 1 }}>{c.bride.nickname} &amp; {c.groom.nickname}</h1>
      <span className="rise d2" style={{ fontFamily: F.bodoni, fontStyle: 'italic', fontSize: 16, marginTop: 8 }}>{longDate(e?.date)}</span>
      <span className="rise d3" style={{ fontSize: 12, color: '#5F5A52', marginTop: 16 }}>Kepada Yth. <b style={{ color: '#3B3833', fontWeight: 500 }}>{guest || 'Tamu Undangan'}</b></span>
      <button className="rise d4 press" onClick={onOpen} style={{ ...btnBase, marginTop: 16, border: '1px solid #3B3833', background: 'transparent', color: '#3B3833', fontSize: 12, fontWeight: 500, letterSpacing: '0.2em', padding: '14px 28px' }}>BUKA UNDANGAN</button>
    </div>
  )
}

function Sprockets() {
  return (
    <div aria-hidden="true" style={{ width: 14, display: 'flex', flexDirection: 'column', justifyContent: 'space-around', alignItems: 'center' }}>
      {[0, 1, 2].map((i) => <span key={i} style={{ width: 7, height: 9, background: '#2A2925', borderRadius: 2 }} />)}
    </div>
  )
}

/** 18 · Editorial Film Foto — magazine cover + vertical film strip auto-filled from the first 4 gallery photos. */
export function FilmCover({ c, guest, onOpen }: CoverProps) {
  const t = THEME_MAP.film
  const e = primaryEvent(c)
  const src = c.gallery.slice(0, 4)
  const frames = Array.from({ length: 4 }, (_, i) => src.length ? src[i % src.length] : '')
  const roll = [...frames, ...frames] // duplicated for a seamless loop
  return (
    <Column bg="#0B0B0A">
    <div style={{ ...fill, display: 'flex', background: '#161513', fontFamily: F.spaceMono, color: '#F1EDE4' }}>
      <div aria-hidden="true" style={{ width: 'min(150px, 36%)', flex: 'none', position: 'relative', overflow: 'hidden', background: '#0B0B0A', borderRight: '1px solid #2A2925' }}>
        <div className="film-roll" style={{ display: 'flex', flexDirection: 'column' }}>
          {roll.map((f, i) => (
            <div key={i} style={{ display: 'flex', padding: '6px 0' }}>
              <Sprockets />
              <PhotoBox t={t} src={f} thumb style={{ flex: 1, minWidth: 0, aspectRatio: '3 / 4', filter: 'grayscale(0.25) contrast(1.05)' }} />
              <Sprockets />
            </div>
          ))}
        </div>
      </div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', padding: '34px 20px 30px' }}>
        <div className="rise" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, letterSpacing: '0.14em', color: '#B3AD9F' }}><span>VOL. 01</span><span>{dotDate(e?.date, '.')}</span></div>
        <div style={{ height: 1, background: '#3A3833', margin: '12px 0 0' }} />
        <div className="rise d1" style={{ marginTop: 20, width: '100%', aspectRatio: '3 / 4', maxHeight: '38dvh', overflow: 'hidden' }}>
          <PhotoBox t={t} src={c.cover_photo} priority alt={`Foto ${c.bride.nickname} & ${c.groom.nickname}`} style={{ width: '100%', height: '100%' }} />
        </div>
        <span className="rise d2" style={{ fontSize: 10, letterSpacing: '0.2em', color: '#C9A86A', marginTop: 20 }}>THE WEDDING ISSUE</span>
        <h1 className="rise d2" style={{ margin: '6px 0 0', fontFamily: F.instrument, fontWeight: 400, fontSize: nameSize(c, 54, 42), lineHeight: 0.92, overflowWrap: 'anywhere' }}>{c.bride.nickname}<br /><i style={{ color: '#C9A86A' }}>&amp;</i> {c.groom.nickname}</h1>
        <p className="rise d3" style={{ margin: '12px 0 0', fontSize: 11, lineHeight: 1.7, color: '#CFC9BC' }}>{longDate(e?.date)}{e?.venue ? `. ${e.venue}` : ''}</p>
        <div className="rise d4" style={{ marginTop: 'auto', paddingTop: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: 10, letterSpacing: '0.14em', color: '#B3AD9F' }}>UNTUK</span>
          <span style={{ fontFamily: F.instrument, fontSize: 22, lineHeight: 1.1 }}>{guest || 'Tamu Undangan'}</span>
          <button className="press" onClick={onOpen} style={{ ...btnBase, marginTop: 14, border: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#F1EDE4', color: '#161513', fontSize: 12, fontWeight: 700, letterSpacing: '0.1em', padding: '15px 16px' }}>
            BUKA UNDANGAN <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
        </div>
      </div>
    </div>
    </Column>
  )
}
