/**
 * Motion Story palettes (themes 31–33). Same scenes and choreography, three moods:
 *   merpati: day, cream paper + magenta script + pink doodles (closest to the business team's reference video)
 *   senja:   dusk, peach paper + brick-brown script + warm sunset sky
 *   malam:   night, navy paper + gold-cream script, moon, stars and a lit lantern
 */
export type StoryLook = {
  key: 'merpati' | 'senja' | 'malam'
  time: 'day' | 'dusk' | 'night'
  paper: string // page background
  grain: string // paper fibre tint
  ink: string // script & line art
  inkSoft: string
  text: string // body copy
  card: string // surface for forms on this paper
  gold: string; goldLight: string; goldDeep: string
  pink: string; pinkDeep: string
  lilac: string
  leaf: string; leafDeep: string; leafLight: string
  trunk: string
  stone: string; stoneLight: string; stoneDeep: string
  door: string; doorDeep: string
  sky: [string, string] // [horizon glow, ground line]; fades to the paper colour upward
  blossomTree?: boolean
  camera?: boolean // opening plays as a camera reel (scroll-driven pan/zoom) instead of stacked scenes; off = stacked scenes
  catA: string; catAStripe: string; catB: string; catBStripe: string; catEye: string
  rug: string; lamp: string; sofa: string; sofaLight: string
  giftBox: string; giftRibbon: string; envelope: string
}

export const STORY_LOOKS: Record<StoryLook['key'], StoryLook> = {
  merpati: {
    key: 'merpati', time: 'day', camera: true,
    paper: '#FBF1DC', grain: '#E9D7B4', ink: '#A0175E', inkSoft: '#C24A86', text: '#6E2148', card: '#FFFAF0',
    gold: '#E4AC32', goldLight: '#F7D774', goldDeep: '#B27818',
    pink: '#F6B6C9', pinkDeep: '#E2678F', lilac: '#9A79CF',
    leaf: '#86C155', leafDeep: '#4F9334', leafLight: '#C3E39A', trunk: '#8A5A3B',
    stone: '#B9A1A5', stoneLight: '#D8C6C6', stoneDeep: '#9C8186', door: '#C2454E', doorDeep: '#8E2A34',
    sky: ['#FBF1DC', '#FBF1DC'],
    catA: '#8D8F96', catAStripe: '#55575E', catB: '#F2A34A', catBStripe: '#D9782A', catEye: '#3A2A22',
    rug: '#EDD2CB', lamp: '#F4C27A', sofa: '#EE9FA6', sofaLight: '#F6B9BD',
    giftBox: '#D62A3A', giftRibbon: '#7DB7E8', envelope: '#F7C1D3',
  },
  senja: {
    key: 'senja', time: 'dusk', camera: true,
    paper: '#FCEEE2', grain: '#EED3BD', ink: '#8E3B27', inkSoft: '#B8603F', text: '#5E3022', card: '#FFF8F1',
    gold: '#E2A847', goldLight: '#F6D48C', goldDeep: '#A87124',
    pink: '#F7BFA6', pinkDeep: '#DD7A5B', lilac: '#B985AE',
    leaf: '#9DB46E', leafDeep: '#677F44', leafLight: '#D2DDA6', trunk: '#7A4D33',
    stone: '#C9A893', stoneLight: '#E3CBBA', stoneDeep: '#A8866F', door: '#4F7A83', doorDeep: '#33555C',
    sky: ['#F7B995', '#F9CDB0'], blossomTree: true,
    catA: '#F2EEE8', catAStripe: '#C9BFB3', catB: '#5D4A40', catBStripe: '#3A2D27', catEye: '#2E211B',
    rug: '#EFCDB8', lamp: '#F2B86B', sofa: '#7FA3A0', sofaLight: '#A2C2BD',
    giftBox: '#C9553A', giftRibbon: '#F3D6A0', envelope: '#F6D2BF',
  },
  malam: {
    key: 'malam', time: 'night', camera: true,
    paper: '#1C2546', grain: '#2C3762', ink: '#F4D98C', inkSoft: '#E7C46A', text: '#EDE7D8', card: '#252F57',
    gold: '#F0C75E', goldLight: '#FCE7A6', goldDeep: '#B88A2C',
    pink: '#F2AFC2', pinkDeep: '#E27E9C', lilac: '#B3A6EC',
    leaf: '#4F7F63', leafDeep: '#33584A', leafLight: '#7FAE8E', trunk: '#5C4236',
    stone: '#7C7E9E', stoneLight: '#9C9EBC', stoneDeep: '#5E607E', door: '#8D3B4D', doorDeep: '#5F2433',
    sky: ['#2B3766', '#2F3B6C'],
    catA: '#2F2F36', catAStripe: '#17171C', catB: '#E9E3D6', catBStripe: '#C9C0AE', catEye: '#F4D98C',
    rug: '#2E3A6A', lamp: '#F0C75E', sofa: '#6B5BA6', sofaLight: '#8676BE',
    giftBox: '#C84A5F', giftRibbon: '#F0C75E', envelope: '#E8D7F1',
  },
}

export const storyLookOf = (slug: string): StoryLook => STORY_LOOKS[slug as StoryLook['key']] || STORY_LOOKS.merpati
export const isStorySlug = (slug: string) => slug in STORY_LOOKS

/** Opening shots of the camera reel, in default order (keys match backend invitation.StoryShots). */
export const STORY_SHOTS = [
  { key: 'langit', label: 'Merpati & cincin' },
  { key: 'taman', label: 'Taman & pintu' },
  { key: 'rumah', label: 'Ruang tamu' },
] as const
