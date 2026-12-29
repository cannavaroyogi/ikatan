'use client'
import type { ComponentType } from 'react'
import type { CoverProps } from './types'
import { BaliCover, BlushCover, CelestialCover, IslamiCover, JawaCover, MonokromCover, RoyalCover, RusticCover, SageCover, TerracottaCover } from './classic'
import { ArcadeCover, DimensiCover, KubusCover, PixelCover } from './premium'
import { JourneyCover } from './journey'
import { AbuCover, FilmCover, IvoryCover } from './photo'
import { BiruCover, BotaniCover, BurgundiCover, MochaCover, RomansaCover, SampanyeCover } from './editorial'
import { MalamCover, MerpatiCover, SenjaCover } from '../story/StoryView'
import { CustomCover, HtmlCover } from '../custom'
import { DongengCover, HutanCover, KakaoCover, LavenderCover, MauveCover, TanahCover } from './illus'

/** stage: rendered on a fixed 390×844 artboard and scaled to fit (layout is absolute/3D). */
export const COVERS: Record<string, { C: ComponentType<CoverProps>; stage: boolean }> = {
  sage: { C: SageCover, stage: false },
  'desain-video': { C: CustomCover, stage: false },
  'desain-html': { C: HtmlCover, stage: false },
  jawa: { C: JawaCover, stage: false },
  monokrom: { C: MonokromCover, stage: false },
  blush: { C: BlushCover, stage: false },
  royal: { C: RoyalCover, stage: false },
  rustic: { C: RusticCover, stage: false },
  bali: { C: BaliCover, stage: false },
  islami: { C: IslamiCover, stage: false },
  terracotta: { C: TerracottaCover, stage: false },
  celestial: { C: CelestialCover, stage: false },
  dimensi: { C: DimensiCover, stage: true },
  pixel: { C: PixelCover, stage: true },
  kubus: { C: KubusCover, stage: true },
  arcade: { C: ArcadeCover, stage: true },
  journey: { C: JourneyCover, stage: true },
  abu: { C: AbuCover, stage: false },
  ivory: { C: IvoryCover, stage: false },
  film: { C: FilmCover, stage: false },
  mocha: { C: MochaCover, stage: false },
  botani: { C: BotaniCover, stage: false },
  sampanye: { C: SampanyeCover, stage: false },
  romansa: { C: RomansaCover, stage: false },
  biru: { C: BiruCover, stage: false },
  burgundi: { C: BurgundiCover, stage: false },
  kakao: { C: KakaoCover, stage: false },
  dongeng: { C: DongengCover, stage: false },
  mauve: { C: MauveCover, stage: false },
  lavender: { C: LavenderCover, stage: false },
  tanah: { C: TanahCover, stage: false },
  hutan: { C: HutanCover, stage: false },
  merpati: { C: MerpatiCover, stage: false },
  senja: { C: SenjaCover, stage: false },
  malam: { C: MalamCover, stage: false },
}
