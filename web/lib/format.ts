import type { Content, EventItem } from './types'

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const DINO = ['Ngahad', 'Senen', 'Selasa', 'Rebo', 'Kemis', 'Jemuah', 'Setu']
const PASARAN = ['Legi', 'Pahing', 'Pon', 'Wage', 'Kliwon']

export function parseDate(d?: string): Date | null {
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return null
  const [y, m, day] = d.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, day))
}

export function primaryEvent(c: Content): EventItem | undefined {
  return [...c.events].filter((e) => parseDate(e.date)).sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))[0] || c.events[0]
}

export function longDate(d?: string) {
  const t = parseDate(d)
  if (!t) return 'Tanggal menyusul'
  return `${HARI[t.getUTCDay()]}, ${t.getUTCDate()} ${BULAN[t.getUTCMonth()]} ${t.getUTCFullYear()}`
}
export function shortDate(d?: string) {
  const t = parseDate(d)
  if (!t) return '—'
  return `${t.getUTCDate()} ${BULAN[t.getUTCMonth()]} ${t.getUTCFullYear()}`
}
export function dotDate(d?: string, sep = ' · ') {
  const t = parseDate(d)
  if (!t) return '—'
  return [String(t.getUTCDate()).padStart(2, '0'), String(t.getUTCMonth() + 1).padStart(2, '0'), t.getUTCFullYear()].join(sep)
}
export function dayName(d?: string) {
  const t = parseDate(d)
  return t ? HARI[t.getUTCDay()] : ''
}
export function monthShort(d?: string) {
  const t = parseDate(d)
  return t ? BULAN[t.getUTCMonth()].slice(0, 3).toUpperCase() + ' ' + t.getUTCFullYear() : ''
}
export function dayNum(d?: string) {
  const t = parseDate(d)
  return t ? String(t.getUTCDate()) : '—'
}
/** Javanese day + pasaran, e.g. "Setu Legi". Reference: 17 Aug 1945 = Jumat Legi. */
export function javaneseDate(d?: string) {
  const t = parseDate(d)
  if (!t) return 'Tanggal menyusul'
  const ref = Date.UTC(1945, 7, 17)
  const days = Math.round((t.getTime() - ref) / 86400000)
  const pasaran = PASARAN[((days % 5) + 5) % 5]
  return `${DINO[t.getUTCDay()]} ${pasaran}, ${t.getUTCDate()} ${BULAN[t.getUTCMonth()]} ${t.getUTCFullYear()}`
}
export function roman(n: number) {
  const map: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
  let out = ''
  for (const [v, s] of map) while (n >= v) { out += s; n -= v }
  return out
}
export function romanDate(d?: string) {
  const t = parseDate(d)
  if (!t) return '—'
  return `${roman(t.getUTCDate())} · ${roman(t.getUTCMonth() + 1)} · ${roman(t.getUTCFullYear())}`
}
export function timeRange(e?: EventItem) {
  if (!e?.start) return ''
  const f = (s: string) => s.replace(':', '.')
  return `${f(e.start)}${e.end ? ' – ' + f(e.end) : ''} ${e.timezone || 'WIB'}`
}
export function eventStart(e?: EventItem): Date | null {
  if (!e || !parseDate(e.date)) return null
  const off = { WIB: '+07:00', WITA: '+08:00', WIT: '+09:00' }[e.timezone] || '+07:00'
  return new Date(`${e.date}T${e.start || '08:00'}:00${off}`)
}
export function rupiah(n: number) {
  return 'Rp' + n.toLocaleString('id-ID')
}
export function relTime(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 60) return 'baru saja'
  if (s < 3600) return `${Math.floor(s / 60)} menit lalu`
  if (s < 86400) return `${Math.floor(s / 3600)} jam lalu`
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} hari lalu`
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}
export function venueLine(e?: EventItem) {
  if (!e) return ''
  return [e.venue, e.address].filter(Boolean).join(', ')
}

/**
 * Link "Petunjuk arah". Pakai tautan Google Maps dari pengantin jika masih berlaku;
 * tautan kosong/terpotong (mis. "https://maps.app.goo.gl/") dan goo.gl/maps lama
 * (Firebase Dynamic Links, sudah dimatikan Google) jatuh ke rute Google Maps berdasarkan alamat.
 */
export function directionsUrl(e?: EventItem): string {
  if (!e) return ''
  const raw = (e.maps_url || '').trim()
  if (raw) {
    try {
      const u = new URL(raw)
      const host = u.hostname.toLowerCase()
      const path = u.pathname.replace(/\/+$/, '')
      const ok = u.protocol === 'https:' && (
        (host === 'maps.app.goo.gl' && /^\/[A-Za-z0-9_-]{4,}$/.test(path)) ||
        ((host === 'maps.google.com' || /^(www\.)?google\.(com|co\.id)$/.test(host)) && (host === 'maps.google.com' || path.startsWith('/maps')) && (path.length > 5 || u.search.length > 1))
      )
      if (ok) return u.toString()
    } catch { /* fall through */ }
  }
  const dest = venueLine(e)
  return dest ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}` : ''
}
