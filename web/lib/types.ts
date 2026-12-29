export type Person = { nickname: string; full_name: string; parents: string; instagram: string }
export type EventItem = { title: string; date: string; start: string; end: string; timezone: string; venue: string; address: string; maps_url: string }
export type StoryItem = { date: string; title: string; text: string; photo?: string }
export type Gift = { bank: string; number: string; holder: string }
export type Content = {
  bride: Person
  groom: Person
  opening: string
  quote: string
  events: EventItem[]
  cover_photo: string
  bride_photo?: string
  groom_photo?: string
  couple_photo?: string
  event_bg_photo?: string
  closing_photo?: string
  gallery: string[]
  music: { path: string; title: string }
  story: StoryItem[]
  gifts_enabled: boolean
  gifts_consent: boolean
  gifts: Gift[]
  rsvp_enabled: boolean
  wishes_enabled: boolean
  /** illustrated themes: bride drawn with a veil (default) or a hijab */
  bride_style?: 'veil' | 'hijab'
  /** Motion Story themes: animals in the scenes (default cat) and the opening shots to play, in order */
  story_pet?: 'cat' | 'dog' | 'rabbit' | 'none'
  story_scenes?: string[]
  /** "Desain Sendiri": the customer's own video or HTML page (src/poster are filled in on publish) */
  custom?: { media_id: string; src?: string; poster?: string }
}
export type Wish = { id: string; name: string; message: string; created_at: string; is_hidden?: boolean; reported_count?: number }
export type Invitation = {
  id: string
  slug: string
  template: string
  template_tier: 'classic' | 'premium' | 'custom'
  package: 'basic' | 'premium' | 'custom'
  status: 'draft' | 'active' | 'expired'
  is_private: boolean
  paid_at: string | null
  revisions_used: number
  revision_limit: number | null
  published_version: number
  slug_changes?: number
  slug_changes_left?: number
  published_at: string | null
  event_date: string | null
  expires_at: string | null
  created_at: string
  updated_at: string
  bride?: string
  groom?: string
  has_draft_changes: boolean
}
export type User = { id: string; email: string; name: string; auth_provider: string; is_admin: boolean }
export type Me = { user: User | null; google_enabled: boolean; env: string; mock_payment: boolean; payment_mode?: 'mock' | 'sandbox' | 'production' | 'testing'; payment_approval?: boolean }
export type Order = { id: string; invitation_id: string; type: 'new' | 'upgrade'; package: string; amount_idr: number; status: string; gateway: string; paid_at: string | null; expires_at?: string | null; created_at: string; needs_approval?: boolean
  instructions?: { mode: string; message?: string; methods?: string[]; provider?: string; environment?: 'sandbox' | 'production'; payment_id?: string; hosted_url?: string } }
export type Guest = { id: string; name: string; phone: string | null; link: string; sent_at: string | null; created_at: string; attending: boolean | null; pax: number | null }
export type Media = { id: string; kind: 'photo' | 'music' | 'video' | 'site'; status: string; review?: 'pending' | 'approved' | 'rejected'; review_note?: string | null; preview_url?: string; public_path: string | null; thumb_path: string | null; reject_reason: string | null; created_at: string }
