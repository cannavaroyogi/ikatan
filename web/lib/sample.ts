import type { Content, Wish } from './types'

/** CC0 demo photos (Unsplash via Wikimedia Commons) — see public/assets/demo/CREDITS.txt. Demo/preview only. */
const D = (n: string) => `/assets/demo/${n}.jpg`
export const DEMO_PHOTOS = {
  cover_photo: D('cover'), bride_photo: D('bride'), groom_photo: D('groom'), couple_photo: D('couple'),
  event_bg_photo: D('event'), closing_photo: D('closing'),
  gallery: ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8'].map(D),
}

/** Fill empty photo slots with demo photos — for theme thumbnails only, never saved. */
export function withDemoPhotos(c: Content): Content {
  return {
    ...c,
    cover_photo: c.cover_photo || DEMO_PHOTOS.cover_photo,
    bride_photo: c.bride_photo || DEMO_PHOTOS.bride_photo,
    groom_photo: c.groom_photo || DEMO_PHOTOS.groom_photo,
    couple_photo: c.couple_photo || DEMO_PHOTOS.couple_photo,
    event_bg_photo: c.event_bg_photo || DEMO_PHOTOS.event_bg_photo,
    closing_photo: c.closing_photo || DEMO_PHOTOS.closing_photo,
    gallery: c.gallery.length ? c.gallery : DEMO_PHOTOS.gallery,
  }
}

/** Demo data used on the landing page and theme previews (/tema/[slug]). */
export const SAMPLE: Content = {
  bride: { nickname: 'Rani', full_name: 'Rani Maharani', parents: 'Putri dari Bpk. Hendra & Ibu Sari', instagram: '' },
  groom: { nickname: 'Dimas', full_name: 'Dimas Pratama', parents: 'Putra dari Bpk. Agus & Ibu Wulan', instagram: '' },
  opening: 'Dengan memohon rahmat Tuhan Yang Maha Esa, kami bermaksud menyelenggarakan pernikahan putra-putri kami:',
  quote: 'Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan untukmu dari jenismu sendiri, agar kamu merasa tenteram kepadanya.',
  events: [
    { title: 'Akad nikah', date: '2027-02-13', start: '08:00', end: '10:00', timezone: 'WIB', venue: 'Gedung Graha Sabha', address: 'Jl. Merdeka No. 10, Bandung', maps_url: '' },
    { title: 'Resepsi', date: '2027-02-13', start: '11:00', end: '14:00', timezone: 'WIB', venue: 'Gedung Graha Sabha', address: 'Jl. Merdeka No. 10, Bandung', maps_url: '' },
  ],
  ...DEMO_PHOTOS,
  music: { path: '/music/salut-damour.mp3', title: "Salut d'Amour — Elgar" },
  story: [
    { date: '2019 · Bandung', title: 'Pertama bertemu', text: 'Kenalan di kepanitiaan acara kampus. Satu rapat, lalu ngobrol sampai larut.', photo: D('story') },
    { date: '2021', title: 'Resmi jadian', text: 'Setelah dua tahun berteman, akhirnya satu tim untuk seterusnya.' },
    { date: '2026', title: 'Lamaran', text: 'Dua keluarga bertemu dan merestui langkah kami berikutnya.' },
  ],
  gifts_enabled: true,
  gifts_consent: true,
  gifts: [{ bank: 'BCA', number: '1234567890', holder: 'Rani Maharani' }],
  rsvp_enabled: true,
  wishes_enabled: true,
}

export const SAMPLE_WISHES: Wish[] = [
  { id: 's1', name: 'Sinta', message: 'Selamat Rani & Dimas! Semoga sakinah, mawaddah, warahmah.', created_at: new Date(Date.now() - 3600e3).toISOString() },
  { id: 's2', name: 'Pak Joko', message: 'Bahagia selalu sampai kakek nenek.', created_at: new Date(Date.now() - 86400e3).toISOString() },
]

export const SAMPLE_GUEST = 'Budi Santoso & Keluarga'
