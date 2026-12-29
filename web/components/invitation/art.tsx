'use client'
/**
 * Original couple illustration for the "Ilustrasi" collection (themes 25–30).
 * Style: elegant faceless figures with long proportions (deliberately not chibi), flat fills with soft shading,
 * outfits coloured per theme so no two themes dress the couple alike. Bride: veil or hijab (content.bride_style,
 * falling back to the theme default from HIJAB_DEFAULT);
 * theme 'hutan' dresses the couple in Javanese attire (kebaya + jarik / beskap + blangkon, batik kawung).
 * Purely decorative to screen readers except where a label is passed.
 */
import { useId, type CSSProperties } from 'react'
import type { ThemeSlug } from './themes'

export type Outfit = {
  skinA: string // bride
  skinB: string // groom
  hair: string
  dress: string // bride gown / kebaya
  dressShade: string
  sash?: string
  veil: string
  hijab: string
  suit: string
  suitShade: string
  shirt: string
  tie: string
  trousers: string
  shoes: string
  flowers: string[]
  leaf: string
  outline?: string // sketch style
  javanese?: { batik: string; batikInk: string }
}

export const OUTFITS: Partial<Record<ThemeSlug, Outfit>> = {
  kakao: { skinA: '#E9C4A3', skinB: '#C89670', hair: '#2E211B', dress: '#FFFCF6', dressShade: '#EDE1D0', sash: '#D0B99F', veil: '#FFFFFF', hijab: '#B08F72', suit: '#8A6A52', suitShade: '#6F5441', shirt: '#FBF6ED', tie: '#49372D', trousers: '#6F5441', shoes: '#3B2C24', flowers: ['#FFFFFF', '#D0B99F', '#E9DCCB'], leaf: '#8E9775' },
  dongeng: { skinA: '#D9A882', skinB: '#B98260', hair: '#2B231C', dress: '#FBFAF4', dressShade: '#E5EADF', sash: '#A8B69B', veil: '#FFFFFF', hijab: '#94A586', suit: '#78876C', suitShade: '#5F6D55', shirt: '#F8F5EC', tie: '#46543F', trousers: '#46543F', shoes: '#2F3A2A', flowers: ['#FFFFFF', '#F3E6C4', '#A8B69B'], leaf: '#78876C' },
  mauve: { skinA: '#F0CDB0', skinB: '#CF9F7C', hair: '#3A2620', dress: '#F7E6E3', dressShade: '#E9CBC7', sash: '#D2A3A4', veil: '#FFFFFF', hijab: '#D2A3A4', suit: '#684A50', suitShade: '#533A3F', shirt: '#FCF7F5', tie: '#A77C86', trousers: '#533A3F', shoes: '#3A2A2E', flowers: ['#D2A3A4', '#FFFFFF', '#A77C86'], leaf: '#9AA58C' },
  lavender: { skinA: '#E4B996', skinB: '#BE8A66', hair: '#2C2230', dress: '#FFFFFF', dressShade: '#ECE6F3', sash: '#B8A4D4', veil: '#FFFFFF', hijab: '#A994C9', suit: '#62566F', suitShade: '#4E445A', shirt: '#FAF8FC', tie: '#B8A4D4', trousers: '#4E445A', shoes: '#2F2838', flowers: ['#B8A4D4', '#FFFFFF', '#8E7AAE'], leaf: '#9DAA94', outline: '#62566F' },
  tanah: { skinA: '#D29D76', skinB: '#A9714E', hair: '#2A1C16', dress: '#FFF8EE', dressShade: '#EBDCC6', sash: '#D6A27F', veil: '#FFFDF8', hijab: '#D6A27F', suit: '#B86F50', suitShade: '#9A5A3F', shirt: '#F7F0E5', tie: '#754B3A', trousers: '#754B3A', shoes: '#4A2F24', flowers: ['#D6A27F', '#FFF8EE', '#B86F50'], leaf: '#8C8F5E' },
  hutan: { skinA: '#DDAE88', skinB: '#B57E5A', hair: '#1F1915', dress: '#E4D2B2', dressShade: '#CDB892', veil: '#FFFFFF', hijab: '#E4D2B2', suit: '#3E5949', suitShade: '#2F4538', shirt: '#F6F1E7', tie: '#C9AE80', trousers: '#5B4336', shoes: '#2A211B', flowers: ['#FFFFFF', '#F6F1E7'], leaf: '#3E5949', javanese: { batik: '#5B4336', batikInk: '#E4D2B2' } },
}

const FALLBACK = OUTFITS.kakao!

export { brideHijab } from './themes'

type Props = {
  slug: ThemeSlug | string
  hijab?: boolean
  only?: 'bride' | 'groom'
  width?: number | string
  style?: CSSProperties
  className?: string
  label?: string
}

/** Couple (or a single figure) on a 300×400 artboard. */
export function CoupleArt({ slug, hijab = false, only, width = 260, style, className, label }: Props) {
  const o = OUTFITS[slug as ThemeSlug] || FALLBACK
  const uid = useId().replace(/:/g, '')
  const kawung = `kw${uid}`
  const ol = o.outline ? { stroke: o.outline, strokeWidth: 1.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const } : {}
  const vb = only === 'bride' ? '30 40 150 360' : only === 'groom' ? '120 40 150 360' : '20 40 260 360'
  const solo = !!only
  return (
    <svg viewBox={vb} width={width} className={className} style={{ display: 'block', overflow: 'visible', ...style }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        {o.javanese && (
          <pattern id={kawung} width="20" height="20" patternUnits="userSpaceOnUse">
            <rect width="20" height="20" fill={o.javanese.batik} />
            <g fill={o.javanese.batikInk} fillOpacity=".85">
              <ellipse cx="10" cy="4.6" rx="3.2" ry="4.6" /><ellipse cx="10" cy="15.4" rx="3.2" ry="4.6" /><ellipse cx="4.6" cy="10" rx="4.6" ry="3.2" /><ellipse cx="15.4" cy="10" rx="4.6" ry="3.2" />
            </g>
            <g fill={o.javanese.batik}><circle cx="10" cy="10" r="1.3" /><circle cx="10" cy="4.6" r=".8" /><circle cx="10" cy="15.4" r=".8" /><circle cx="4.6" cy="10" r=".8" /><circle cx="15.4" cy="10" r=".8" /></g>
          </pattern>
        )}
      </defs>
      {/* ground shadow */}
      <ellipse cx={only === 'groom' ? 195 : only === 'bride' ? 105 : 150} cy="388" rx={solo ? 62 : 118} ry="8" fill="#000" fillOpacity=".07" />
      {only !== 'groom' && <Bride o={o} hijab={hijab} solo={solo} ol={ol} kawung={kawung} />}
      {only !== 'bride' && <Groom o={o} solo={solo} ol={ol} kawung={kawung} />}
      {!solo && <><circle cx="146" cy="226" r="6.5" fill={o.skinA} {...ol} /><circle cx="152" cy="229" r="6.5" fill={o.skinB} {...ol} /></>}
    </svg>
  )
}

type Part = { o: Outfit; solo: boolean; ol: object; kawung: string }

function Bride({ o, hijab, solo, ol, kawung }: Part & { hijab: boolean }) {
  const jv = !!o.javanese
  return (
    <g>
      {/* veil behind the body */}
      {!hijab && !jv && <path d="M105 60C78 70 62 160 52 300C70 320 92 318 104 300C118 318 140 320 158 300C148 160 132 70 105 60Z" fill={o.veil} fillOpacity=".55" {...ol} />}
      {/* sanggul (bun) + ronce melati for the Javanese bride */}
      {jv && !hijab && <><ellipse cx="105" cy="70" rx="22" ry="16" fill={o.hair} /><path d="M122 76C130 110 128 150 122 196" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeDasharray="1 6" strokeLinecap="round" /></>}
      {/* skirt */}
      {jv
        ? <><path d="M91 166H119L126 382H84Z" fill={`url(#${kawung})`} {...ol} /><path d="M112 168L100 382" stroke={o.javanese!.batikInk} strokeOpacity=".5" strokeWidth="1.2" fill="none" /></>
        : <><path d="M93 164H117Q128 262 166 380Q105 394 44 380Q82 262 93 164Z" fill={o.dress} {...ol} /><path d="M105 168Q112 270 130 386Q148 384 166 380Q128 262 117 164Z" fill={o.dressShade} opacity=".8" /></>}
      {/* bodice (kebaya runs longer) */}
      <path d={jv ? 'M86 124Q105 115 124 124L122 196Q105 204 88 196Z' : 'M88 124Q105 116 122 124L118 168H92Z'} fill={o.dress} {...ol} />
      {jv && <path d="M98 124L105 150L112 124" fill="none" stroke={o.dressShade} strokeWidth="2" />}
      {o.sash && !jv && <path d="M91 160H119L118 170H92Z" fill={o.sash} />}
      {/* arms */}
      <path d="M91 132Q78 178 98 202" fill="none" stroke={o.dressShade} strokeWidth="11" strokeLinecap="round" />
      {solo
        ? <path d="M119 132Q132 178 112 202" fill="none" stroke={o.dressShade} strokeWidth="11" strokeLinecap="round" />
        : <path d="M120 134Q132 182 142 222" fill="none" stroke={o.dressShade} strokeWidth="11" strokeLinecap="round" />}
      {/* bouquet */}
      <g className="sway">
        <path d="M100 206l-6 34M104 206l4 36" stroke={o.sash || o.leaf} strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <ellipse cx="92" cy="200" rx="9" ry="5" fill={o.leaf} transform="rotate(-30 92 200)" />
        <ellipse cx="116" cy="200" rx="9" ry="5" fill={o.leaf} transform="rotate(30 116 200)" />
        {[[98, 196, 0], [110, 194, 1], [104, 188, 2], [93, 190, 1], [115, 203, 2], [104, 202, 0]].map(([x, y, k], i) => <circle key={i} cx={x} cy={y} r="6.5" fill={o.flowers[k % o.flowers.length]} {...ol} />)}
      </g>
      {/* neck + head */}
      <rect x="99" y="102" width="12" height="22" rx="5" fill={o.skinA} />
      {hijab ? (
        <>
          <path d="M105 58C128 58 134 84 129 106L136 134Q105 150 74 134L81 106C76 84 82 58 105 58Z" fill={o.hijab} {...ol} />
          <path d="M105 64C121 64 125 82 122 98Q118 112 105 114Q92 112 88 98C85 82 89 64 105 64Z" fill={o.dressShade} opacity=".55" />
          <ellipse cx="105" cy="90" rx="12.5" ry="16" fill={o.skinA} />
          <path d="M92 74Q105 66 118 74" fill="none" stroke="#FFFFFF" strokeOpacity=".8" strokeWidth="2.4" strokeDasharray=".1 5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx="105" cy="88" rx="16" ry="19" fill={o.skinA} {...ol} />
          <path d="M88 90Q86 64 105 64Q124 64 122 90Q119 76 105 75Q92 76 88 90Z" fill={o.hair} />
          {!jv && <><circle cx="94" cy="68" r="3" fill={o.flowers[0]} /><circle cx="100" cy="64" r="3" fill={o.flowers[1 % o.flowers.length]} /><circle cx="110" cy="64" r="3" fill={o.flowers[0]} /><circle cx="116" cy="68" r="3" fill={o.flowers[1 % o.flowers.length]} /></>}
          {jv && <path d="M94 66Q105 58 116 66" fill="none" stroke={o.tie} strokeWidth="2.4" />}
        </>
      )}
    </g>
  )
}

function Groom({ o, solo, ol, kawung }: Part) {
  const jv = !!o.javanese
  return (
    <g>
      {/* legs */}
      <path d="M170 248L166 378H183L186 262L189 378H206L202 248Z" fill={o.trousers} {...ol} />
      <ellipse cx="174" cy="380" rx="11" ry="4.5" fill={o.shoes} /><ellipse cx="198" cy="380" rx="11" ry="4.5" fill={o.shoes} />
      {/* jarik for beskap */}
      {jv && <><path d="M157 226H215L211 352H161Z" fill={`url(#${kawung})`} {...ol} />{[180, 184, 188, 192].map((x) => <path key={x} d={`M${x} 300V352`} stroke={o.javanese!.batikInk} strokeOpacity=".6" strokeWidth="1" />)}</>}
      {/* jacket */}
      <path d={jv ? 'M152 128Q186 116 220 128L224 176L216 236H156L148 176Z' : 'M152 128Q186 116 220 128L224 176L215 262H157L148 176Z'} fill={o.suit} {...ol} />
      <path d={jv ? 'M186 122L220 128L224 176L216 236H186Z' : 'M186 122L220 128L224 176L215 262H186Z'} fill={o.suitShade} opacity=".55" />
      {jv ? (
        <>
          <path d="M176 120Q186 126 196 120L196 128Q186 132 176 128Z" fill={o.shirt} />
          {[146, 162, 178, 194, 210].map((y, i) => <circle key={y} cx={200 - i * 1.2} cy={y} r="2.2" fill={o.tie} />)}
          <path d="M150 222L222 222" stroke={o.tie} strokeWidth="4" />
        </>
      ) : (
        <>
          <path d="M175 124L186 164L197 124Z" fill={o.shirt} />
          <path d="M175 124L186 172M197 124L186 172" stroke={o.suitShade} strokeWidth="2.2" fill="none" />
          <path d="M180 128L186 132L192 128L192 136L186 132L180 136Z" fill={o.tie} />
          <circle cx="205" cy="146" r="3.4" fill={o.flowers[0]} /><ellipse cx="208" cy="150" rx="3" ry="1.6" fill={o.leaf} />
        </>
      )}
      {/* arms */}
      <path d="M216 138Q228 194 222 246" fill="none" stroke={o.suitShade} strokeWidth="15" strokeLinecap="round" />
      <circle cx="222" cy="252" r="6.5" fill={o.skinB} {...ol} />
      {solo
        ? <><path d="M156 138Q144 194 150 246" fill="none" stroke={o.suitShade} strokeWidth="15" strokeLinecap="round" /><circle cx="150" cy="252" r="6.5" fill={o.skinB} {...ol} /></>
        : <path d="M157 138Q150 186 152 222" fill="none" stroke={o.suitShade} strokeWidth="15" strokeLinecap="round" />}
      {/* neck + head */}
      <rect x="180" y="102" width="12" height="22" rx="5" fill={o.skinB} />
      <ellipse cx="186" cy="86" rx="17" ry="20.5" fill={o.skinB} {...ol} />
      {jv ? (
        <>
          <path d="M168 86Q167 60 186 60Q205 60 204 86Q186 78 168 86Z" fill={`url(#${kawung})`} {...ol} />
          <path d="M168 86Q186 78 204 86" fill="none" stroke={o.tie} strokeWidth="2.4" />
        </>
      ) : (
        <path d="M168 86Q167 62 187 62Q206 62 204 84Q198 72 186 74Q175 75 168 86Z" fill={o.hair} />
      )}
    </g>
  )
}
