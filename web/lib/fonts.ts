import {
  Amiri, Baloo_2, Bricolage_Grotesque, Caveat, Cinzel, Cormorant_Garamond, DM_Sans, DM_Serif_Display, Fraunces,
  Great_Vibes, Inter_Tight, Italiana, Josefin_Sans, Lato, Lora, Manrope, Marcellus, Outfit, Pinyon_Script,
  Plus_Jakarta_Sans, Press_Start_2P, Silkscreen, Unbounded, VT323, Work_Sans,
  Playfair_Display, Alex_Brush, Montserrat, Bodoni_Moda, Mrs_Saint_Delafield, Jost, Instrument_Serif, Space_Mono,
  Yellowtail, Mali,
} from 'next/font/google'

// Brand fonts (preloaded)
export const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--f-jakarta', display: 'swap' })
export const cormorant = Cormorant_Garamond({ subsets: ['latin'], weight: ['500', '600', '700'], style: ['normal', 'italic'], variable: '--f-cormorant', display: 'swap' })

// Theme fonts: self-hosted, subset, swap; not preloaded (only fetched when a theme uses them).
export const greatVibes = Great_Vibes({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--f-greatvibes' })
export const cinzel = Cinzel({ subsets: ['latin'], display: 'swap', preload: false, weight: ['400', '600'], variable: '--f-cinzel' })
export const caveat = Caveat({ subsets: ['latin'], display: 'swap', preload: false, weight: ['600'], variable: '--f-caveat' })
export const pressStart = Press_Start_2P({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--f-pressstart' })
export const unbounded = Unbounded({ subsets: ['latin'], display: 'swap', preload: false, weight: ['400', '700'], variable: '--f-unbounded' })
export const interTight = Inter_Tight({ subsets: ['latin'], display: 'swap', preload: false, weight: ['300', '500', '800'], variable: '--f-intertight' })
export const marcellus = Marcellus({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--f-marcellus' })
export const pinyon = Pinyon_Script({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--f-pinyon' })
export const lora = Lora({ subsets: ['latin'], display: 'swap', preload: false, weight: ['400', '600'], variable: '--f-lora' })
export const josefin = Josefin_Sans({ subsets: ['latin'], display: 'swap', preload: false, weight: ['400', '600'], variable: '--f-josefin' })
export const dmSerif = DM_Serif_Display({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', style: ['normal', 'italic'], variable: '--f-dmserif' })
export const manrope = Manrope({ subsets: ['latin'], display: 'swap', preload: false, weight: ['400', '600'], variable: '--f-manrope' })
export const amiri = Amiri({ subsets: ['latin'], display: 'swap', preload: false, weight: ['400', '700'], style: ['normal', 'italic'], variable: '--f-amiri' })
export const lato = Lato({ subsets: ['latin'], display: 'swap', preload: false, weight: ['400', '700'], variable: '--f-lato' })
export const fraunces = Fraunces({ subsets: ['latin'], display: 'swap', preload: false, style: ['normal', 'italic'], variable: '--f-fraunces' })
export const workSans = Work_Sans({ subsets: ['latin'], display: 'swap', preload: false, weight: ['400', '600'], variable: '--f-worksans' })
export const italiana = Italiana({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--f-italiana' })
export const outfit = Outfit({ subsets: ['latin'], display: 'swap', preload: false, weight: ['300', '500'], variable: '--f-outfit' })
export const dmSans = DM_Sans({ subsets: ['latin'], display: 'swap', preload: false, weight: ['400', '600'], variable: '--f-dmsans' })
export const bricolage = Bricolage_Grotesque({ subsets: ['latin'], display: 'swap', preload: false, weight: ['400', '800'], variable: '--f-bricolage' })
export const silkscreen = Silkscreen({ subsets: ['latin'], display: 'swap', preload: false, weight: ['400', '700'], variable: '--f-silkscreen' })
export const vt323 = VT323({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--f-vt323' })
export const baloo = Baloo_2({ subsets: ['latin'], display: 'swap', preload: false, weight: ['500', '700', '800'], variable: '--f-baloo' })
export const playfair = Playfair_Display({ subsets: ['latin'], display: 'swap', preload: false, weight: ['500', '600'], style: ['normal', 'italic'], variable: '--f-playfair' })
export const alexBrush = Alex_Brush({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--f-alexbrush' })
export const montserrat = Montserrat({ subsets: ['latin'], display: 'swap', preload: false, weight: ['400', '500', '600'], variable: '--f-montserrat' })
export const bodoni = Bodoni_Moda({ subsets: ['latin'], display: 'swap', preload: false, weight: ['500'], style: ['normal', 'italic'], variable: '--f-bodoni' })
export const delafield = Mrs_Saint_Delafield({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--f-delafield' })
export const jost = Jost({ subsets: ['latin'], display: 'swap', preload: false, weight: ['400', '500'], variable: '--f-jost' })
export const instrument = Instrument_Serif({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', style: ['normal', 'italic'], variable: '--f-instrument' })
// Motion Story (31–33): brush-script names + rounded handwritten body, after the business team's motion reference.
export const yellowtail = Yellowtail({ subsets: ['latin'], display: 'swap', preload: false, weight: '400', variable: '--f-yellowtail' })
export const mali = Mali({ subsets: ['latin'], display: 'swap', preload: false, weight: ['400', '500', '600'], variable: '--f-mali' })
export const spaceMono = Space_Mono({ subsets: ['latin'], display: 'swap', preload: false, weight: ['400', '700'], variable: '--f-spacemono' })

export const fontVars = [
  jakarta, cormorant, greatVibes, cinzel, caveat, pressStart, unbounded, interTight, marcellus, pinyon, lora, josefin,
  dmSerif, manrope, amiri, lato, fraunces, workSans, italiana, outfit, dmSans, bricolage, silkscreen, vt323, baloo,
  playfair, alexBrush, montserrat, bodoni, delafield, jost, instrument, spaceMono, yellowtail, mali,
].map((f) => f.variable).join(' ')

export const F = {
  yellowtail: 'var(--f-yellowtail), cursive',
  mali: 'var(--f-mali), system-ui, sans-serif',
  playfair: 'var(--f-playfair), Georgia, serif',
  alexBrush: 'var(--f-alexbrush), cursive',
  montserrat: 'var(--f-montserrat), system-ui, sans-serif',
  bodoni: 'var(--f-bodoni), Georgia, serif',
  delafield: 'var(--f-delafield), cursive',
  jost: 'var(--f-jost), system-ui, sans-serif',
  instrument: 'var(--f-instrument), Georgia, serif',
  spaceMono: 'var(--f-spacemono), ui-monospace, monospace',
  jakarta: 'var(--f-jakarta), system-ui, sans-serif',
  cormorant: 'var(--f-cormorant), Georgia, serif',
  greatVibes: 'var(--f-greatvibes), cursive',
  cinzel: 'var(--f-cinzel), serif',
  caveat: 'var(--f-caveat), cursive',
  pressStart: 'var(--f-pressstart), monospace',
  unbounded: 'var(--f-unbounded), sans-serif',
  interTight: 'var(--f-intertight), sans-serif',
  marcellus: 'var(--f-marcellus), serif',
  pinyon: 'var(--f-pinyon), cursive',
  lora: 'var(--f-lora), serif',
  josefin: 'var(--f-josefin), sans-serif',
  dmSerif: 'var(--f-dmserif), serif',
  manrope: 'var(--f-manrope), sans-serif',
  amiri: 'var(--f-amiri), serif',
  lato: 'var(--f-lato), sans-serif',
  fraunces: 'var(--f-fraunces), serif',
  workSans: 'var(--f-worksans), sans-serif',
  italiana: 'var(--f-italiana), serif',
  outfit: 'var(--f-outfit), sans-serif',
  dmSans: 'var(--f-dmsans), sans-serif',
  bricolage: 'var(--f-bricolage), sans-serif',
  silkscreen: 'var(--f-silkscreen), monospace',
  vt323: 'var(--f-vt323), monospace',
  baloo: 'var(--f-baloo), sans-serif',
}
