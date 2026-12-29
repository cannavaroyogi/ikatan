'use client'
// "Video story": asks the server for a vertical MP4 of the Motion Story opening (≈18 s, ends on names, date and the
// invitation link) to post on WhatsApp/Instagram Stories. Videos are rendered one at a time in a queue and deleted
// automatically after a few days, so the owner is nudged to download.
import { useCallback, useEffect, useState } from 'react'
import { api, errMsg } from '@/lib/api'
import { useToast } from '@/components/ui/Toast'
import type { Invitation } from '@/lib/types'

type Reel = { id: string; status: 'queued' | 'rendering' | 'done' | 'failed' | 'expired'; guest_name: string; url: string | null; size_bytes: number | null; position?: number; error: string | null; created_at: string; expires_at: string | null }
type ListResp = { reels: Reel[]; enabled: boolean; retention_hours: number }

const when = (s: string) => new Date(s).toLocaleString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
const mb = (n: number | null) => (n ? (n / 1048576).toFixed(1) + ' MB' : '')

export function StoryVideo({ inv }: { inv: Invitation }) {
  const toast = useToast()
  const [data, setData] = useState<ListResp | null>(null)
  const [guest, setGuest] = useState('')
  const [busy, setBusy] = useState(false)
  const published = inv.published_version > 0 && inv.status === 'active'

  const load = useCallback(async () => setData(await api<ListResp>(`/v1/invitations/${inv.id}/reels`)), [inv.id])
  useEffect(() => { load().catch(() => {}) }, [load])
  const latest = data?.reels[0]
  const waiting = latest?.status === 'queued' || latest?.status === 'rendering'
  useEffect(() => {
    if (!waiting) return
    const t = setInterval(() => load().catch(() => {}), 4000)
    return () => clearInterval(t)
  }, [waiting, load])

  const create = async () => {
    setBusy(true)
    try {
      await api(`/v1/invitations/${inv.id}/reels`, { method: 'POST', body: { guest_name: guest } })
      await load()
    } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
  }
  const share = async (r: Reel) => {
    try {
      const blob = await (await fetch(r.url!)).blob()
      const file = new File([blob], 'video-undangan.mp4', { type: 'video/mp4' })
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Video undangan' })
      else { window.location.href = r.url + '?download=1'; toast('Perangkat ini belum bisa berbagi video langsung, videonya diunduh saja ya') }
    } catch (e) { if ((e as Error).name !== 'AbortError') toast(errMsg(e), 'err') }
  }

  const older = (data?.reels || []).slice(1).filter((r) => r.status === 'done')
  return (
    <div className="stack" style={{ gap: 12, padding: '14px 16px', margin: '0 0 16px', borderRadius: 12, background: 'var(--cream-2)' }}>
      <div>
        <div style={{ fontWeight: 600 }}>Video story untuk WhatsApp & Instagram</div>
        <p className="tiny muted" style={{ margin: '4px 0 0' }}>Video vertikal ±18 detik dari adegan pembuka, lengkap dengan musik, diakhiri nama, tanggal, dan link undangan. Pasang link undangan sebagai stiker/tautan saat memposting.</p>
      </div>
      {data && !data.enabled ? <p className="small muted" style={{ margin: 0 }}>Fitur video sedang tidak tersedia.</p>
        : !published ? <p className="small muted" style={{ margin: 0 }}>Terbitkan undangan dulu, lalu buat videonya di sini. Video memakai versi yang sudah terbit.</p>
          : <>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <label className="small" style={{ flex: '1 1 220px', display: 'grid', gap: 4 }}>
                <span>Nama tamu di video <span className="muted">(opsional)</span></span>
                <input className="input" value={guest} maxLength={60} placeholder="mis. Keluarga Bapak Budi" onChange={(e) => setGuest(e.target.value)} disabled={waiting} />
              </label>
              <button type="button" className="btn btn-primary btn-sm" onClick={create} disabled={busy || waiting}>{waiting ? 'Sedang diproses…' : 'Buat video'}</button>
            </div>
            {latest && (
              <div role="status" aria-live="polite" className="small" style={{ padding: '10px 12px', borderRadius: 10, background: '#fff', border: '1px solid var(--line)' }}>
                {latest.status === 'queued' && <>Dalam antrean{latest.position ? ` (urutan ke-${latest.position})` : ''}. Satu video butuh sekitar 1–3 menit; halaman ini memperbarui sendiri.</>}
                {latest.status === 'rendering' && <>Video sedang direkam{latest.guest_name ? ` untuk ${latest.guest_name}` : ''}…</>}
                {latest.status === 'failed' && <>{latest.error || 'Video gagal dibuat.'} Silakan coba lagi.</>}
                {latest.status === 'expired' && <>Video terakhir sudah dihapus otomatis. Buat lagi kapan saja.</>}
                {latest.status === 'done' && latest.url && (
                  <div className="stack" style={{ gap: 10 }}>
                    <div className="row" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                      <video src={latest.url} controls playsInline preload="metadata" style={{ width: 150, aspectRatio: '9 / 16', borderRadius: 10, background: '#000' }} />
                      <div className="stack" style={{ gap: 8, flex: '1 1 160px' }}>
                        <b>Video siap{latest.guest_name ? ` — untuk ${latest.guest_name}` : ''}</b>
                        <span className="tiny muted">{mb(latest.size_bytes)} · MP4 720×1280</span>
                        <a className="btn btn-primary btn-sm" href={latest.url + '?download=1'} download>Unduh video</a>
                        <button type="button" className="btn btn-sm" onClick={() => share(latest)}>Bagikan…</button>
                        {latest.expires_at && <span className="tiny muted">Tersimpan sampai {when(latest.expires_at)}, setelah itu dihapus otomatis. Unduh dulu, ya.</span>}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
            {older.length > 0 && (
              <div className="tiny muted">Video sebelumnya: {older.map((r, i) => <span key={r.id}>{i ? ' · ' : ''}<a href={r.url + '?download=1'} download>{r.guest_name || 'tanpa nama'}</a></span>)}</div>
            )}
          </>}
    </div>
  )
}
