import type { CSSProperties } from 'react'
import { F } from '@/lib/fonts'

export type ThemeSlug =
  | 'sage' | 'jawa' | 'monokrom' | 'blush' | 'royal' | 'rustic' | 'bali' | 'islami' | 'terracotta' | 'celestial'
  | 'dimensi' | 'pixel' | 'kubus' | 'arcade' | 'journey'
  | 'abu' | 'ivory' | 'film'
  | 'mocha' | 'botani' | 'sampanye' | 'romansa' | 'biru' | 'burgundi'
  | 'kakao' | 'dongeng' | 'mauve' | 'lavender' | 'tanah' | 'hutan'
  | 'merpati' | 'senja' | 'malam'
  | 'desain-video' | 'desain-html'

/** Catalogue grouping, independent of the pricing tier (mirrors templates.collection in the DB). */
export type Collection = 'klasik' | 'animasi' | 'foto' | 'ilustrasi' | 'cerita' | 'sendiri'
export const COLLECTIONS: { key: Collection; label: string; desc: string }[] = [
  { key: 'klasik', label: 'Klasik & Adat', desc: 'Ornamen, motif nusantara, minimalis' },
  { key: 'animasi', label: 'Animasi 3D & Pixel', desc: 'Sampul interaktif yang bisa dimainkan' },
  { key: 'foto', label: 'Foto Editorial', desc: 'Foto prewedding sebagai fokus utama' },
  { key: 'ilustrasi', label: 'Ilustrasi Pasangan', desc: 'Ilustrasi mempelai orisinal, tanpa foto' },
  { key: 'cerita', label: 'Cerita Bergerak', desc: 'Adegan buku cerita beranimasi, seperti video' },
]

export type Theme = {
  slug: ThemeSlug
  no: string
  name: string
  tier: 'classic' | 'premium' | 'custom'
  collection: Collection
  kind?: string
  /** 'photo' (16–18) / 'editorial' (19–24): photo-centric layouts with a labelled bottom nav.
   *  'illus' (25–30): section bands like 1–15, with an original couple illustration instead of photos. */
  family?: 'photo' | 'editorial' | 'illus' | 'story' | 'custom'
  /** photo family: script font for accents & solid colour shown when a photo slot is empty */
  script?: string
  photoFallback?: string
  overlay?: string
  /** content section tokens */
  bg: string
  text: string
  muted: string
  accent: string
  onAccent: string
  surface: string
  border: string
  head: string // heading font
  body: string // body font
  names: string // display font for names
  namesStyle?: CSSProperties
  radius: number // card radius
  btnRadius: number
  card?: CSSProperties
  btn?: CSSProperties
  hero: string // hero band bg
  heroText: string
  ornament: string
  /** small landing/thumbnail swatch */
  thumb: { bg: string; fg: string; font: string; size: number; extra?: CSSProperties }
}

const pixelCard: CSSProperties = { border: '4px solid #1A1C2C', boxShadow: '6px 6px 0 #1A1C2C', borderRadius: 0 }

export const THEMES: Theme[] = [
  {
    slug: 'sage', no: '01', name: 'Sage Botanical', tier: 'classic', collection: 'klasik',
    bg: '#FBF8F3', text: '#1F2A24', muted: '#4A5650', accent: '#2F4A3A', onAccent: '#FFFFFF', surface: '#FFFFFF', border: '#ECE6DC',
    head: F.cormorant, body: F.jakarta, names: F.cormorant, namesStyle: { fontStyle: 'italic', fontWeight: 500 },
    radius: 20, btnRadius: 999, hero: '#2F4A3A', heroText: '#FFFFFF', ornament: '#D9B77E',
    thumb: { bg: '#F3F1EA', fg: '#2F4A3A', font: F.cormorant, size: 30, extra: { fontStyle: 'italic' } },
  },
  {
    slug: 'jawa', no: '02', name: 'Jawa Klasik', tier: 'classic', collection: 'klasik',
    bg: '#F6EEDC', text: '#2A190E', muted: '#5E4630', accent: '#3B2416', onAccent: '#F3E3C3', surface: '#FFFBF2', border: '#E2CFA6',
    head: F.marcellus, body: F.marcellus, names: F.greatVibes, namesStyle: { fontWeight: 400 },
    radius: 4, btnRadius: 4, hero: '#3B2416', heroText: '#F3E3C3', ornament: '#C9A45C',
    thumb: { bg: '#3B2416', fg: '#F3E3C3', font: F.greatVibes, size: 34 },
  },
  {
    slug: 'monokrom', no: '03', name: 'Minimalis Monokrom', tier: 'classic', collection: 'klasik',
    bg: '#FFFFFF', text: '#111111', muted: '#555555', accent: '#111111', onAccent: '#FFFFFF', surface: '#FFFFFF', border: '#111111',
    head: F.interTight, body: F.interTight, names: F.interTight, namesStyle: { fontWeight: 800, letterSpacing: '-0.05em' },
    radius: 0, btnRadius: 0, hero: '#111111', heroText: '#FFFFFF', ornament: '#111111',
    thumb: { bg: '#FFFFFF', fg: '#111111', font: F.interTight, size: 26, extra: { fontWeight: 800, letterSpacing: '-0.04em' } },
  },
  {
    slug: 'blush', no: '04', name: 'Floral Blush', tier: 'classic', collection: 'klasik',
    bg: '#FBEDEA', text: '#6E3B43', muted: '#8A5961', accent: '#A34D5A', onAccent: '#FFFFFF', surface: '#FFFFFF', border: '#F2C9C6',
    head: F.lora, body: F.lora, names: F.pinyon, namesStyle: { fontWeight: 400 },
    radius: 24, btnRadius: 999, hero: '#A34D5A', heroText: '#FFFFFF', ornament: '#EBA9AE',
    thumb: { bg: '#FBEDEA', fg: '#A34D5A', font: F.greatVibes, size: 34 },
  },
  {
    slug: 'royal', no: '05', name: 'Royal Navy & Gold', tier: 'classic', collection: 'klasik',
    bg: '#0F1A33', text: '#F1E6CF', muted: '#C9BFA9', accent: '#D4AF6A', onAccent: '#14213D', surface: '#14213D', border: '#3A4A6B',
    head: F.cinzel, body: F.cormorant, names: F.cinzel, namesStyle: { fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' },
    radius: 0, btnRadius: 0, card: { outline: '1px solid #D4AF6A', outlineOffset: -6 }, hero: '#14213D', heroText: '#F1E6CF', ornament: '#D4AF6A',
    thumb: { bg: '#14213D', fg: '#D4AF6A', font: F.cinzel, size: 22 },
  },
  {
    slug: 'rustic', no: '06', name: 'Rustic Kraft', tier: 'classic', collection: 'klasik',
    bg: '#D6B994', text: '#3E2A1C', muted: '#5A4330', accent: '#5A3A22', onAccent: '#FAF4EA', surface: '#FAF4EA', border: '#C4A47C',
    head: F.caveat, body: F.josefin, names: F.caveat, namesStyle: { fontWeight: 600 },
    radius: 6, btnRadius: 4, card: { boxShadow: '0 12px 30px rgba(62,42,28,0.18)' }, hero: '#5A3A22', heroText: '#FAF4EA', ornament: '#6E7F4E',
    thumb: { bg: '#D6B994', fg: '#3E2A1C', font: F.caveat, size: 34 },
  },
  {
    slug: 'bali', no: '07', name: 'Tropis Bali', tier: 'classic', collection: 'klasik',
    bg: '#F4F1E6', text: '#0F3130', muted: '#33585A', accent: '#0F4C4A', onAccent: '#F4F1E6', surface: '#FFFFFF', border: '#CFE1DA',
    head: F.dmSerif, body: F.manrope, names: F.dmSerif, namesStyle: { fontWeight: 400 },
    radius: 20, btnRadius: 999, hero: '#0F4C4A', heroText: '#F4F1E6', ornament: '#F3C25B',
    thumb: { bg: '#0F4C4A', fg: '#F4F1E6', font: F.cormorant, size: 30 },
  },
  {
    slug: 'islami', no: '08', name: 'Islami Elegan', tier: 'classic', collection: 'klasik',
    bg: '#F7F3EA', text: '#0E4535', muted: '#3F5E52', accent: '#0E5A43', onAccent: '#F7F3EA', surface: '#FFFFFF', border: '#DCCCA6',
    head: F.amiri, body: F.lato, names: F.amiri, namesStyle: { fontWeight: 700 },
    radius: 16, btnRadius: 999, card: { borderTop: '3px solid #C8A96A' }, hero: '#0E5A43', heroText: '#F7F3EA', ornament: '#C8A96A',
    thumb: { bg: '#0E5A43', fg: '#F7F3EA', font: F.cormorant, size: 30, extra: { fontWeight: 700 } },
  },
  {
    slug: 'terracotta', no: '09', name: 'Boho Terracotta', tier: 'classic', collection: 'klasik',
    bg: '#F1E4D3', text: '#4A2418', muted: '#6E4434', accent: '#B8553A', onAccent: '#FFFFFF', surface: '#FBF5EC', border: '#DCC2A4',
    head: F.fraunces, body: F.workSans, names: F.fraunces, namesStyle: { fontWeight: 400, letterSpacing: '-0.02em' },
    radius: 28, btnRadius: 999, hero: '#B8553A', heroText: '#FFFFFF', ornament: '#E5B66F',
    thumb: { bg: '#F1E4D3', fg: '#B8553A', font: F.cormorant, size: 30 },
  },
  {
    slug: 'celestial', no: '10', name: 'Midnight Celestial', tier: 'classic', collection: 'klasik',
    bg: '#0B1026', text: '#E6EAF5', muted: '#A9B3D6', accent: '#E9D8A6', onAccent: '#0B1026', surface: '#121A3A', border: '#2E3870',
    head: F.italiana, body: F.outfit, names: F.italiana, namesStyle: { fontWeight: 400 },
    radius: 18, btnRadius: 999, hero: '#0B1026', heroText: '#E6EAF5', ornament: '#E9D8A6',
    thumb: { bg: '#0B1026', fg: '#E9D8A6', font: F.cormorant, size: 30 },
  },
  {
    slug: 'dimensi', no: '11', name: 'Dimensi 3D', tier: 'premium', collection: 'animasi', kind: '3D: kartu berlapis + cincin berputar',
    bg: '#E9E4F4', text: '#241B3D', muted: '#5B4B8A', accent: '#241B3D', onAccent: '#FFFFFF', surface: '#FFFFFF', border: '#CFC4EA',
    head: F.unbounded, body: F.dmSans, names: F.unbounded, namesStyle: { fontWeight: 700 },
    radius: 26, btnRadius: 999, card: { boxShadow: '0 20px 40px rgba(60,40,110,0.14)', border: 0 }, btn: { boxShadow: '0 6px 0 #5B4B8A' },
    hero: '#241B3D', heroText: '#FFFFFF', ornament: '#A897DB',
    thumb: { bg: '#E9E4F4', fg: '#241B3D', font: F.unbounded, size: 20 },
  },
  {
    slug: 'pixel', no: '12', name: 'Pixel Animasi', tier: 'premium', collection: 'animasi', kind: 'Pixel: sprite mempelai, awan, hati',
    bg: '#6CC4F4', text: '#1A1C2C', muted: '#29366F', accent: '#FFE066', onAccent: '#1A1C2C', surface: '#FFFFFF', border: '#1A1C2C',
    head: F.pressStart, body: F.pressStart, names: F.pressStart, namesStyle: { color: '#FFFFFF', textShadow: '4px 4px 0 #1A1C2C' },
    radius: 0, btnRadius: 0, card: pixelCard, btn: { border: '4px solid #1A1C2C', boxShadow: '6px 6px 0 #1A1C2C' },
    hero: '#5BB450', heroText: '#FFFFFF', ornament: '#E43B44',
    thumb: { bg: '#6CC4F4', fg: '#FFFFFF', font: F.pressStart, size: 12, extra: { textShadow: '2px 2px 0 #1A1C2C' } },
  },
  {
    slug: 'kubus', no: '13', name: 'Kubus 3D', tier: 'premium', collection: 'animasi', kind: '3D: kubus berputar berisi detail acara',
    bg: '#FFE4D6', text: '#12343B', muted: '#3A5A60', accent: '#12343B', onAccent: '#FFE4D6', surface: '#FFF4EE', border: '#F2A07B',
    head: F.bricolage, body: F.bricolage, names: F.bricolage, namesStyle: { fontWeight: 800 },
    radius: 14, btnRadius: 14, btn: { boxShadow: '0 6px 0 #C4502D' }, card: { borderWidth: 2 },
    hero: '#C4502D', heroText: '#FFFFFF', ornament: '#2F7F7A',
    thumb: { bg: '#FFE4D6', fg: '#12343B', font: F.unbounded, size: 20 },
  },
  {
    slug: 'arcade', no: '14', name: 'Pixel Arcade', tier: 'premium', collection: 'animasi', kind: 'Pixel: arcade ceria, pelangi, konfeti & hati',
    bg: '#FFF0F6', text: '#2B1B4A', muted: '#54467F', accent: '#C81E66', onAccent: '#FFFFFF', surface: '#FFFFFF', border: '#2B1B4A',
    head: F.silkscreen, body: F.vt323, names: F.silkscreen, namesStyle: { fontWeight: 700, color: '#FFFFFF', textShadow: '4px 4px 0 #FF4F9A' },
    radius: 0, btnRadius: 0, card: { border: '4px solid #2B1B4A', boxShadow: '6px 6px 0 #FF8CC6', borderRadius: 0 },
    btn: { border: '4px solid #2B1B4A', boxShadow: '5px 5px 0 #2B1B4A' },
    hero: '#6C4CF5', heroText: '#FFFFFF', ornament: '#FFC93C',
    thumb: { bg: '#FFF0F6', fg: '#C81E66', font: F.pressStart, size: 12 },
  },
  {
    slug: 'journey', no: '15', name: 'Journey Map 3D', tier: 'premium', collection: 'animasi', kind: '3D interaktif: peta perjalanan + karakter pemain',
    bg: '#BFE6F5', text: '#1D3557', muted: '#34507A', accent: '#E76F51', onAccent: '#FFFFFF', surface: '#FFFFFF', border: '#1D3557',
    head: F.baloo, body: F.baloo, names: F.baloo, namesStyle: { fontWeight: 800 },
    radius: 24, btnRadius: 16, card: { border: '3px solid #1D3557', boxShadow: '0 10px 0 #1D3557' }, btn: { border: '3px solid #1D3557' },
    hero: '#7CC576', heroText: '#1D3557', ornament: '#FFD166',
    thumb: { bg: '#BFE6F5', fg: '#1D3557', font: F.unbounded, size: 20 },
  },
  {
    slug: 'abu', no: '16', name: 'Abu Foto Elegan', tier: 'classic', collection: 'foto', family: 'photo',
    bg: '#F4F2ED', text: '#3A3A38', muted: '#5E5C58', accent: '#3A3A38', onAccent: '#FFFFFF', surface: '#FFFFFF', border: '#E0DCD3',
    head: F.playfair, body: F.montserrat, names: F.playfair, namesStyle: { fontWeight: 500 }, script: F.alexBrush,
    radius: 10, btnRadius: 6, hero: '#5E5C58', heroText: '#FFFFFF', ornament: '#8C8A86', photoFallback: '#8C8A86', overlay: '45,45,43',
    thumb: { bg: '#8C8A86', fg: '#FFFFFF', font: F.playfair, size: 26 },
  },
  {
    slug: 'ivory', no: '17', name: 'Ivory Arch Foto', tier: 'classic', collection: 'foto', family: 'photo',
    bg: '#F2EEE6', text: '#3B3833', muted: '#5F5A52', accent: '#3B3833', onAccent: '#F2EEE6', surface: '#FBF9F5', border: '#DCD6CB',
    head: F.bodoni, body: F.jost, names: F.bodoni, namesStyle: { fontWeight: 500 }, script: F.delafield,
    radius: 4, btnRadius: 0, hero: '#3B3833', heroText: '#F2EEE6', ornament: '#B8AF9F', photoFallback: '#CFC8BB', overlay: '42,39,35',
    thumb: { bg: '#F2EEE6', fg: '#3B3833', font: F.bodoni, size: 24 },
  },
  {
    slug: 'film', no: '18', name: 'Editorial Film Foto', tier: 'classic', collection: 'foto', family: 'photo',
    bg: '#161513', text: '#F1EDE4', muted: '#B3AD9F', accent: '#C9A86A', onAccent: '#161513', surface: '#1F1E1B', border: '#3A3833',
    head: F.instrument, body: F.spaceMono, names: F.instrument, namesStyle: { fontWeight: 400 }, script: F.instrument,
    radius: 0, btnRadius: 0, hero: '#0B0B0A', heroText: '#F1EDE4', ornament: '#C9A86A', photoFallback: '#3A3833', overlay: '11,11,10',
    thumb: { bg: '#161513', fg: '#F1EDE4', font: F.instrument, size: 28 },
  },
  // ---- 19–24 · Foto Editorial (palet "Photo Invitation" dari tim bisnis) ----
  {
    slug: 'mocha', no: '19', name: 'Mocha Muse', tier: 'classic', collection: 'foto', family: 'editorial', kind: 'Editorial hangat: foto penuh, serif & aksen mocha',
    bg: '#FAF7F2', text: '#3E2C22', muted: '#6E5544', accent: '#604536', onAccent: '#FAF7F2', surface: '#FFFFFF', border: '#E8DDCE',
    head: F.fraunces, body: F.dmSans, names: F.fraunces, namesStyle: { fontWeight: 400 }, script: F.fraunces,
    radius: 0, btnRadius: 0, hero: '#604536', heroText: '#FAF7F2', ornament: '#96765B', photoFallback: '#C6A88B', overlay: '62,44,34',
    thumb: { bg: '#E8DDCE', fg: '#604536', font: F.fraunces, size: 28 },
  },
  {
    slug: 'botani', no: '20', name: 'Sage Botanical Foto', tier: 'classic', collection: 'foto', family: 'editorial', kind: 'Garden wedding: line-art botani tipis',
    bg: '#F7F5EE', text: '#2B3A30', muted: '#55654F', accent: '#35483C', onAccent: '#F7F5EE', surface: '#FFFFFF', border: '#DCE3D6',
    head: F.cormorant, body: F.manrope, names: F.cormorant, namesStyle: { fontWeight: 500, fontStyle: 'italic' }, script: F.cormorant,
    radius: 22, btnRadius: 999, hero: '#35483C', heroText: '#F7F5EE', ornament: '#687D63', photoFallback: '#A5B29A', overlay: '43,58,48',
    thumb: { bg: '#DCE3D6', fg: '#35483C', font: F.cormorant, size: 30, extra: { fontStyle: 'italic' } },
  },
  {
    slug: 'sampanye', no: '21', name: 'Champagne Classic', tier: 'classic', collection: 'foto', family: 'editorial', kind: 'Ballroom formal: bingkai garis ganda, aksen emas kecil',
    bg: '#FAF7F0', text: '#3F322A', muted: '#665246', accent: '#665246', onAccent: '#FAF7F0', surface: '#FFFFFF', border: '#E8D8BE',
    head: F.cormorant, body: F.lato, names: F.italiana, namesStyle: { fontWeight: 400, letterSpacing: '0.04em' }, script: F.cormorant,
    radius: 0, btnRadius: 2, hero: '#665246', heroText: '#FAF7F0', ornament: '#B08D57', photoFallback: '#C7B39A', overlay: '63,50,42',
    thumb: { bg: '#FAF7F0', fg: '#665246', font: F.italiana, size: 26 },
  },
  {
    slug: 'romansa', no: '22', name: 'Blush Romance', tier: 'classic', collection: 'foto', family: 'editorial', kind: 'Lembut & romantis: kartu foto membulat, teks plum',
    bg: '#FBF6F3', text: '#4A333B', muted: '#6E525B', accent: '#634650', onAccent: '#FBF6F3', surface: '#FFFFFF', border: '#F1DEDA',
    head: F.playfair, body: F.jost, names: F.greatVibes, namesStyle: { fontWeight: 400 }, script: F.greatVibes,
    radius: 28, btnRadius: 999, hero: '#634650', heroText: '#FBF6F3', ornament: '#A47780', photoFallback: '#C99A9B', overlay: '74,51,59',
    thumb: { bg: '#F1DEDA', fg: '#634650', font: F.greatVibes, size: 34 },
  },
  {
    slug: 'biru', no: '23', name: 'Dusty Blue', tier: 'classic', collection: 'foto', family: 'editorial', kind: 'Biru muted modern: grid asimetris, sans bersih',
    bg: '#F8FAFB', text: '#24364A', muted: '#4A5F73', accent: '#344B60', onAccent: '#F8FAFB', surface: '#FFFFFF', border: '#D5E1EA',
    head: F.dmSerif, body: F.outfit, names: F.dmSerif, namesStyle: { fontWeight: 400 }, script: F.dmSerif,
    radius: 14, btnRadius: 10, hero: '#344B60', heroText: '#F8FAFB', ornament: '#8FA9BF', photoFallback: '#8FA9BF', overlay: '36,54,74',
    thumb: { bg: '#D5E1EA', fg: '#344B60', font: F.dmSerif, size: 28 },
  },
  {
    slug: 'burgundi', no: '24', name: 'Burgundy Affair', tier: 'classic', collection: 'foto', family: 'editorial', kind: 'Resepsi malam: panel burgundy diselingi bidang ivory',
    bg: '#F6F0E8', text: '#3F1D24', muted: '#6A3F47', accent: '#722F3D', onAccent: '#F6F0E8', surface: '#FFFFFF', border: '#E6D3CC',
    head: F.bodoni, body: F.montserrat, names: F.bodoni, namesStyle: { fontWeight: 500, fontStyle: 'italic' }, script: F.bodoni,
    radius: 0, btnRadius: 0, hero: '#51252D', heroText: '#F6F0E8', ornament: '#B99A68', photoFallback: '#C49A9C', overlay: '81,37,45',
    thumb: { bg: '#722F3D', fg: '#F6F0E8', font: F.bodoni, size: 26, extra: { fontStyle: 'italic' } },
  },
  // ---- 25–30 · Ilustrasi Pasangan (palet "Illustrated Invitation") ----
  {
    slug: 'kakao', no: '25', name: 'Oat & Cocoa', tier: 'premium', collection: 'ilustrasi', family: 'illus', kind: 'Ilustrasi hangat & dewasa, nuansa oat',
    bg: '#FBF6ED', text: '#3B2C24', muted: '#66503F', accent: '#49372D', onAccent: '#FBF6ED', surface: '#FFFFFF', border: '#E9DCCB',
    head: F.fraunces, body: F.workSans, names: F.fraunces, namesStyle: { fontWeight: 400, fontStyle: 'italic' },
    radius: 18, btnRadius: 999, hero: '#E9DCCB', heroText: '#3B2C24', ornament: '#8A6A52',
    thumb: { bg: '#E9DCCB', fg: '#49372D', font: F.fraunces, size: 28, extra: { fontStyle: 'italic' } },
  },
  {
    slug: 'dongeng', no: '26', name: 'Sage Storybook', tier: 'premium', collection: 'ilustrasi', family: 'illus', kind: 'Buku cerita botani: tanaman sederhana, outdoor',
    bg: '#F8F5EC', text: '#2F3A2A', muted: '#55624B', accent: '#46543F', onAccent: '#F8F5EC', surface: '#FFFFFF', border: '#E0E7DA',
    head: F.lora, body: F.manrope, names: F.caveat, namesStyle: { fontWeight: 600 },
    radius: 22, btnRadius: 14, hero: '#E0E7DA', heroText: '#2F3A2A', ornament: '#78876C',
    thumb: { bg: '#E0E7DA', fg: '#46543F', font: F.caveat, size: 32 },
  },
  {
    slug: 'mauve', no: '27', name: 'Blush & Mauve', tier: 'premium', collection: 'ilustrasi', family: 'illus', kind: 'Romantis & manis, pink yang tetap dewasa',
    bg: '#FCF7F5', text: '#4C363B', muted: '#6E5258', accent: '#684A50', onAccent: '#FCF7F5', surface: '#FFFFFF', border: '#F2DFDC',
    head: F.playfair, body: F.lato, names: F.pinyon, namesStyle: { fontWeight: 400 },
    radius: 26, btnRadius: 999, hero: '#F2DFDC', heroText: '#4C363B', ornament: '#A77C86',
    thumb: { bg: '#F2DFDC', fg: '#684A50', font: F.pinyon, size: 32 },
  },
  {
    slug: 'lavender', no: '28', name: 'Lavender Sketch', tier: 'premium', collection: 'ilustrasi', family: 'illus', kind: 'Sketsa tangan & cat air ringan, lavender',
    bg: '#FAF8FC', text: '#3E3548', muted: '#5E536B', accent: '#62566F', onAccent: '#FAF8FC', surface: '#FFFFFF', border: '#E7E0EF',
    head: F.cormorant, body: F.jost, names: F.caveat, namesStyle: { fontWeight: 600 },
    radius: 16, btnRadius: 999, hero: '#E7E0EF', heroText: '#3E3548', ornament: '#8E7AAE',
    thumb: { bg: '#E7E0EF', fg: '#62566F', font: F.caveat, size: 32 },
  },
  {
    slug: 'tanah', no: '29', name: 'Terracotta Tale', tier: 'premium', collection: 'ilustrasi', family: 'illus', kind: 'Earthy & playful: bentuk organik, tekstur kertas',
    bg: '#F7F0E5', text: '#4A2F24', muted: '#6E4A3A', accent: '#754B3A', onAccent: '#F7F0E5', surface: '#FFFBF4', border: '#E2CFB7',
    head: F.dmSerif, body: F.workSans, names: F.dmSerif, namesStyle: { fontWeight: 400 },
    radius: 30, btnRadius: 999, hero: '#E2CFB7', heroText: '#4A2F24', ornament: '#B86F50',
    thumb: { bg: '#E2CFB7', fg: '#754B3A', font: F.dmSerif, size: 28 },
  },
  {
    slug: 'hutan', no: '30', name: 'Forest & Champagne', tier: 'premium', collection: 'ilustrasi', family: 'illus', kind: 'Modern tradisional Jawa: beskap, kebaya & batik kawung',
    bg: '#F6F1E7', text: '#2C3B31', muted: '#55604F', accent: '#3E5949', onAccent: '#F6F1E7', surface: '#FFFFFF', border: '#E4D2B2',
    head: F.marcellus, body: F.lato, names: F.marcellus, namesStyle: { fontWeight: 400, letterSpacing: '0.04em' },
    radius: 6, btnRadius: 4, hero: '#3E5949', heroText: '#F6F1E7', ornament: '#C9AE80',
    thumb: { bg: '#3E5949', fg: '#E4D2B2', font: F.marcellus, size: 24 },
  },
]


// ---- 31–33 · Cerita Bergerak (Motion Story, after the business team's motion reference) ----
THEMES.push(
  {
    slug: 'merpati', no: '31', name: 'Merpati Cinta', tier: 'premium', collection: 'cerita', family: 'story', kind: 'Buku cerita bergerak: merpati & cincin, stiker doodle pink',
    bg: '#FBF1DC', text: '#6E2148', muted: '#8A4A6B', accent: '#A0175E', onAccent: '#FBF1DC', surface: '#FFFAF0', border: '#F2CFDB',
    head: F.yellowtail, body: F.mali, names: F.yellowtail, namesStyle: { fontWeight: 400 },
    radius: 20, btnRadius: 999, hero: '#F6B6C9', heroText: '#6E2148', ornament: '#E2678F',
    thumb: { bg: '#FBF1DC', fg: '#A0175E', font: F.yellowtail, size: 34 },
  },
  {
    slug: 'senja', no: '32', name: 'Senja Taman', tier: 'premium', collection: 'cerita', family: 'story', kind: 'Buku cerita bergerak: taman saat senja, nuansa peach',
    bg: '#FCEEE2', text: '#5E3022', muted: '#7E5141', accent: '#8E3B27', onAccent: '#FCEEE2', surface: '#FFF8F1', border: '#F0CDBB',
    head: F.yellowtail, body: F.mali, names: F.yellowtail, namesStyle: { fontWeight: 400 },
    radius: 20, btnRadius: 999, hero: '#F7BFA6', heroText: '#5E3022', ornament: '#DD7A5B',
    thumb: { bg: '#F9C7A6', fg: '#8E3B27', font: F.yellowtail, size: 34 },
  },
  {
    slug: 'malam', no: '33', name: 'Malam Berbintang', tier: 'premium', collection: 'cerita', family: 'story', kind: 'Buku cerita bergerak: malam berbintang, emas di atas navy',
    bg: '#1C2546', text: '#EDE7D8', muted: '#C9C3D8', accent: '#F4D98C', onAccent: '#1C2546', surface: '#252F57', border: '#3A4677',
    head: F.yellowtail, body: F.mali, names: F.yellowtail, namesStyle: { fontWeight: 400 },
    radius: 20, btnRadius: 999, hero: '#252F57', heroText: '#F4D98C', ornament: '#F0C75E',
    thumb: { bg: '#1C2546', fg: '#F4D98C', font: F.yellowtail, size: 34 },
  },
)

/**
 * "Desain Sendiri": not themes of ours but the customer's own video or HTML design, which we put online
 * (Paket Desain Sendiri). Kept out of THEMES so the catalogue, counts and /tema list only our designs.
 */
export const CUSTOM_THEMES: Theme[] = [
  {
    slug: 'desain-video', no: 'V', name: 'Desain Sendiri · Video', tier: 'custom', collection: 'sendiri', family: 'custom', kind: 'Video undangan buatan Anda, dengan tombol putar & jeda',
    bg: '#14110F', text: '#F6F1EA', muted: '#C9BFB3', accent: '#E9D3A8', onAccent: '#14110F', surface: '#FFFFFF', border: '#E6E1D8',
    head: F.cormorant, body: F.jakarta, names: F.cormorant, namesStyle: { fontStyle: 'italic', fontWeight: 500 },
    radius: 14, btnRadius: 999, hero: '#14110F', heroText: '#F6F1EA', ornament: '#E9D3A8',
    thumb: { bg: '#14110F', fg: '#E9D3A8', font: F.cormorant, size: 30 },
  },
  {
    slug: 'desain-html', no: 'H', name: 'Desain Sendiri · HTML', tier: 'custom', collection: 'sendiri', family: 'custom', kind: 'Halaman HTML buatan Anda (file .html atau .zip)',
    bg: '#F4F1EC', text: '#1F2A24', muted: '#4A5650', accent: '#2F4A3A', onAccent: '#FFFFFF', surface: '#FFFFFF', border: '#E6E1D8',
    head: F.cormorant, body: F.jakarta, names: F.cormorant, namesStyle: { fontStyle: 'italic', fontWeight: 500 },
    radius: 14, btnRadius: 999, hero: '#2F4A3A', heroText: '#FFFFFF', ornament: '#B9C7B5',
    thumb: { bg: '#2F4A3A', fg: '#FFFFFF', font: F.cormorant, size: 30 },
  },
]
export const isCustom = (slug: string) => slug === 'desain-video' || slug === 'desain-html'

export const THEME_MAP = Object.fromEntries([...THEMES, ...CUSTOM_THEMES].map((t) => [t.slug, t])) as Record<ThemeSlug, Theme>

/** Photo-centric families (labelled bottom nav, photo sections). */
export const isPhotoFamily = (t: Theme) => t.family === 'photo' || t.family === 'editorial'

/** Themes whose bride wears a hijab unless the couple picks the veil. */
export const HIJAB_DEFAULT = new Set<string>(['kakao', 'dongeng', 'mauve'])
/** Resolve the bride's style: explicit choice wins, otherwise the theme default. */
export const brideHijab = (slug: string, style?: 'veil' | 'hijab') => (style ? style === 'hijab' : HIJAB_DEFAULT.has(slug))

export function getTheme(slug: string): Theme {
  return THEME_MAP[slug as ThemeSlug] || THEMES[0]
}
