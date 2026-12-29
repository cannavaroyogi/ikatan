'use client'
/** Covers for the Foto Editorial collection (19–24). Composition follows each theme's hero variant. */
import type { CSSProperties, ReactNode } from 'react'
import { dayName, dayNum, longDate, primaryEvent, shortDate } from '@/lib/format'
import { THEME_MAP, type ThemeSlug } from '../themes'
import { PhotoBox } from '../photo'
import { EDITORIAL, Ornament } from '../editorial'
import type { CoverProps } from './types'

const fill: CSSProperties = { position: 'relative', width: '100%', height: '100%', minHeight: 640, boxSizing: 'border-box', overflow: 'hidden' }

function makeCover(slug: ThemeSlug) {
  return function EditorialCover({ c, guest, onOpen }: CoverProps) {
    const t = THEME_MAP[slug]
    const ed = EDITORIAL[slug]!
    const e = primaryEvent(c)
    const long = (c.bride.nickname + c.groom.nickname).length > 13
    const alt = `Foto ${c.bride.nickname} & ${c.groom.nickname}`
    const names = (size: number, color?: string) => (
      <h1 className="rise d1" style={{ margin: 0, fontFamily: t.names, fontWeight: 400, fontSize: long ? size * 0.8 : size, lineHeight: 1, color, overflowWrap: 'anywhere', ...t.namesStyle }}>
        {c.bride.nickname} <span style={{ fontFamily: t.script, fontStyle: 'italic', color: t.ornament }}>&amp;</span> {c.groom.nickname}
      </h1>
    )
    const guestBlock = (muted: string, strong: string, align: 'left' | 'center' = 'left') => (
      <div className="rise d3" style={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: align === 'center' ? 'center' : 'flex-start' }}>
        <span style={{ fontSize: 12, color: muted }}>Kepada Yth. Bapak/Ibu/Saudara/i</span>
        <span style={{ fontFamily: t.head, fontSize: 20, color: strong }}>{guest || 'Tamu Undangan'}</span>
      </div>
    )
    const open = (bg: string, fg: string, align: 'flex-start' | 'center' = 'flex-start') => (
      <button className="rise d4 press" onClick={onOpen} style={{ alignSelf: align, minHeight: 48, padding: '13px 26px', border: 0, cursor: 'pointer', borderRadius: t.btnRadius, background: bg, color: fg, fontFamily: 'inherit', fontSize: 13, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase' }}>Buka undangan</button>
    )
    const kicker = (col: string) => <span className="rise" style={{ fontSize: 11, letterSpacing: '0.32em', textTransform: 'uppercase', color: col }}>The Wedding of</span>
    let body: ReactNode
    switch (ed.hero) {
      case 'panel':
        body = (
          <div style={{ ...fill, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', background: t.photoFallback }}>
            <PhotoBox t={t} src={c.cover_photo} alt={alt} priority style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
            <div style={{ position: 'relative', margin: '0 18px 18px', background: ed.deep, color: ed.deepText, padding: '28px 24px 26px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {kicker(ed.deepMuted)}{names(46, ed.deepText)}
              <Ornament kind={ed.ornament} color={t.ornament} />
              <span className="rise d2" style={{ fontSize: 12, letterSpacing: '0.16em', textTransform: 'uppercase' }}>{longDate(e?.date)}</span>
              {guestBlock(ed.deepMuted, ed.deepText)}
              {open(t.bg, t.accent)}
            </div>
          </div>
        )
        break
      case 'frame':
        body = (
          <div style={{ ...fill, background: t.bg, color: t.text, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: '36px 28px', textAlign: 'center' }}>
            {kicker(t.muted)}
            <Ornament kind={ed.ornament} color={t.ornament} />
            <div className="rise d1" style={{ width: 'min(70%, 270px)', aspectRatio: '1 / 1', padding: 8, border: `1px solid ${t.ornament}`, outline: `1px solid ${t.ornament}`, outlineOffset: 4, background: t.surface, boxSizing: 'border-box' }}>
              <PhotoBox t={t} src={c.cover_photo} alt={alt} priority style={{ width: '100%', height: '100%' }} />
            </div>
            <div style={{ marginTop: 10 }}>{names(44)}</div>
            <span className="rise d2" style={{ fontSize: 12, letterSpacing: '0.26em', textTransform: 'uppercase' }}>{longDate(e?.date)}</span>
            {guestBlock(t.muted, t.text, 'center')}
            {open(t.accent, t.onAccent, 'center')}
          </div>
        )
        break
      case 'inset':
        body = (
          <div style={{ ...fill, background: ed.panel, color: t.text, display: 'flex', flexDirection: 'column', padding: 16 }}>
            <div className="rise" style={{ position: 'relative', flex: 1, minHeight: 0, borderRadius: t.radius, overflow: 'hidden' }}>
              <PhotoBox t={t} src={c.cover_photo} alt={alt} priority style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
            </div>
            <div style={{ position: 'relative', margin: '-56px 12px 0', background: t.bg, borderRadius: t.radius, padding: '24px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center', boxShadow: '0 18px 40px rgba(0,0,0,0.1)' }}>
              {kicker(t.muted)}{names(slug === 'romansa' ? 52 : 44)}
              <Ornament kind={ed.ornament} color={t.ornament} />
              <span className="rise d2" style={{ fontSize: 12, letterSpacing: '0.14em', textTransform: 'uppercase' }}>{longDate(e?.date)}</span>
              {guestBlock(t.muted, t.text, 'center')}
              {open(t.accent, t.onAccent, 'center')}
            </div>
          </div>
        )
        break
      case 'offset':
        body = (
          <div style={{ ...fill, background: t.bg, color: t.text, display: 'flex', flexDirection: 'column', padding: '30px 0 34px' }}>
            <div aria-hidden="true" style={{ position: 'absolute', top: 0, right: 0, width: '60%', height: '62%', background: ed.panel }} />
            <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '40px minmax(0,1fr)', gap: 12, paddingRight: 24 }}>
              <span aria-hidden="true" style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', justifySelf: 'center', alignSelf: 'end', fontSize: 11, letterSpacing: '0.34em', textTransform: 'uppercase', color: t.muted }}>{shortDate(e?.date)}</span>
              <div className="rise" style={{ position: 'relative', borderRadius: t.radius, overflow: 'hidden', boxShadow: `14px 14px 0 ${ed.panel}` }}>
                <PhotoBox t={t} src={c.cover_photo} alt={alt} priority style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
              </div>
            </div>
            <div style={{ position: 'relative', padding: '28px 24px 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {kicker(t.muted)}{names(50)}
              <span className="rise d2" style={{ fontSize: 14 }}>{longDate(e?.date)}</span>
              {guestBlock(t.muted, t.text)}
              {open(t.accent, t.onAccent)}
            </div>
          </div>
        )
        break
      default: // split
        body = (
          <div style={{ ...fill, background: t.bg, color: t.text, display: 'flex', flexDirection: 'column' }}>
            <div className="rise" style={{ position: 'relative', flex: 1, minHeight: 0 }}>
              <PhotoBox t={t} src={c.cover_photo} alt={alt} priority style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
            </div>
            <div style={{ padding: '26px 24px 34px', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 14, alignItems: 'end' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{kicker(t.muted)}{names(50)}</div>
                <span className="rise d2" style={{ fontFamily: t.head, fontSize: 14, lineHeight: 1.35, textAlign: 'right', borderLeft: `1px solid ${t.ornament}`, paddingLeft: 12 }}>{dayName(e?.date)}<br /><b style={{ fontSize: 32, fontWeight: 400 }}>{dayNum(e?.date)}</b><br />{shortDate(e?.date).replace(/^\d+\s/, '')}</span>
              </div>
              {guestBlock(t.muted, t.text)}
              {open(t.accent, t.onAccent)}
            </div>
          </div>
        )
    }
    return (
      <div style={{ ...fill, background: ed.deep }}>
        {c.cover_photo && <img src={c.cover_photo} alt="" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(28px) brightness(0.7)', transform: 'scale(1.15)' }} />}
        <div style={{ position: 'relative', height: '100%', maxWidth: 480, margin: '0 auto', fontFamily: t.body, boxShadow: '0 0 60px rgba(0,0,0,0.3)' }}>{body}</div>
      </div>
    )
  }
}

export const MochaCover = makeCover('mocha')
export const BotaniCover = makeCover('botani')
export const SampanyeCover = makeCover('sampanye')
export const RomansaCover = makeCover('romansa')
export const BiruCover = makeCover('biru')
export const BurgundiCover = makeCover('burgundi')
