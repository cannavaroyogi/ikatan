/**
 * Built-in background music. The first six are real recordings of public-domain works
 * (recordings released as public domain / CC0 / CC BY — credits in /music/CREDITS.txt).
 * The last three are the older in-house synthesised tracks (tools/music), kept so
 * invitations that picked them keep playing.
 */
export const MUSIC_LIBRARY = [
  { path: '/music/salut-damour.mp3', title: "Salut d'Amour — Elgar", mood: 'Biola & piano · romantis', length: '2:30' },
  { path: '/music/romanze-mozart.mp3', title: 'Romanze — Mozart', mood: 'Orkestra gesek (biola) · anggun', length: '3:18' },
  { path: '/music/jesu-joy.mp3', title: "Jesu, Joy of Man's Desiring — Bach", mood: 'Orkestra barok · khidmat', length: '3:21' },
  { path: '/music/clair-de-lune.mp3', title: 'Clair de Lune — Debussy', mood: 'Piano solo · syahdu', length: '3:59' },
  { path: '/music/nocturne-chopin.mp3', title: 'Nocturne Op. 9 No. 2 — Chopin', mood: 'Piano solo · romantis', length: '4:19' },
  { path: '/music/wedding-march.mp3', title: 'Wedding March — Mendelssohn', mood: 'Orkestra penuh · megah', length: '3:00' },
  { path: '/music/senja-berdua.mp3', title: 'Senja Berdua', mood: 'Sintetis · jazz saksofon', length: '2:17' },
  { path: '/music/kanon-d.mp3', title: 'Kanon in D (Pachelbel)', mood: 'Sintetis · piano & strings', length: '2:09' },
  { path: '/music/janji-suci.mp3', title: 'Janji Suci', mood: 'Sintetis · piano ballad', length: '1:47' },
] as const

export const DEFAULT_MUSIC = MUSIC_LIBRARY[0]
export const isLibraryMusic = (p: string) => MUSIC_LIBRARY.some((m) => m.path === p)
