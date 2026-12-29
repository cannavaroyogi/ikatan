'use client'
// "Desain Sendiri": upload the couple's own video or HTML design (tab Edit), plus the helpers the editor uses to
// show it in the live preview. Videos are compressed by our renderer (one at a time); HTML waits for an admin.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { EditorCtx } from './Editor'
import { api, ApiError, errMsg } from '@/lib/api'
import { useToast } from '@/components/ui/Toast'
import type { Content, Media } from '@/lib/types'

export type DesignKind = 'video' | 'site'
export const designKind = (template: string): DesignKind | null => (template === 'desain-video' ? 'video' : template === 'desain-html' ? 'site' : null)

/** The couple's uploaded designs of the template's kind, refreshed while one is still being processed. */
export function useDesigns(invId: string, kind: DesignKind | null) {
  const [list, setList] = useState<Media[]>([])
  const refresh = useCallback(async () => {
    if (!kind) return []
    const r = await api<{ media: Media[] }>(`/v1/invitations/${invId}/media`)
    const mine = r.media.filter((m) => m.kind === kind)
    setList(mine)
    return mine
  }, [invId, kind])
  useEffect(() => { refresh().catch(() => {}) }, [refresh])
  const busy = list.some((m) => m.status === 'processing' || m.status === 'transcoding' || (m.kind === 'site' && m.review === 'pending'))
  useEffect(() => {
    if (!busy) return
    const t = setInterval(() => refresh().catch(() => {}), list.some((m) => m.review === 'pending') && !list.some((m) => m.status !== 'ready' && m.status !== 'rejected') ? 20000 : 3000)
    return () => clearInterval(t)
  }, [busy, list, refresh])
  return { list, refresh }
}

/** Content for the editor's preview: the chosen design's playable source (the draft only stores its id). */
export function withDesign(c: Content, designs: Media[]): Content {
  const m = c.custom && designs.find((x) => x.id === c.custom!.media_id && x.status === 'ready')
  if (!m) return c.custom ? { ...c, custom: { media_id: c.custom.media_id } } : c
  return m.kind === 'site'
    ? { ...c, custom: { media_id: m.id, src: m.preview_url } }
    : { ...c, custom: { media_id: m.id, src: m.public_path || undefined, poster: m.thumb_path || undefined } }
}

const ACCEPT: Record<DesignKind, string> = { video: 'video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm', site: '.html,.htm,.zip,text/html,application/zip' }
const MAX_MB: Record<DesignKind, number> = { video: 90, site: 20 }

function contentType(f: File, kind: DesignKind) {
  if (kind === 'video') return f.type || (/\.mov$/i.test(f.name) ? 'video/quicktime' : /\.webm$/i.test(f.name) ? 'video/webm' : 'video/mp4')
  if (/\.zip$/i.test(f.name)) return 'application/zip'
  return 'text/html'
}

export function DesignCard({ inv, content: c, setContent, errors, designs, refreshDesigns }: EditorCtx & { designs: Media[]; refreshDesigns: () => Promise<Media[]> }) {
  const toast = useToast()
  const kind = designKind(inv.template)!
  const input = useRef<HTMLInputElement>(null)
  const [up, setUp] = useState<{ name: string; progress: number } | null>(null)
  const [drag, setDrag] = useState(false)
  const chosen = c.custom?.media_id
  const pick = (id: string) => setContent((d) => ({ ...d, custom: { media_id: id } }))

  const upload = async (file: File) => {
    if (file.size > MAX_MB[kind] << 20) { toast(`Maksimal ${MAX_MB[kind]} MB. ${kind === 'video' ? 'Kecilkan resolusi video (720p cukup) lalu coba lagi.' : 'Kompres gambar di dalam ZIP lalu coba lagi.'}`, 'err'); return }
    setUp({ name: file.name, progress: 0 })
    try {
      const r = await api<{ media_id: string; upload: { url: string; method: string; headers: Record<string, string> } }>(`/v1/invitations/${inv.id}/uploads`, { method: 'POST', body: { kind, content_type: contentType(file, kind), size: file.size } })
      await new Promise<void>((resolve, reject) => {
        const x = new XMLHttpRequest()
        x.open(r.upload.method || 'PUT', r.upload.url)
        Object.entries(r.upload.headers || {}).forEach(([k, v]) => { if (k.toLowerCase() !== 'content-length' && k.toLowerCase() !== 'host') x.setRequestHeader(k, v) })
        x.upload.onprogress = (e) => e.lengthComputable && setUp({ name: file.name, progress: Math.round((e.loaded / e.total) * 100) })
        x.onload = () => (x.status < 300 ? resolve() : reject(new Error('Unggah gagal (' + x.status + ')')))
        x.onerror = () => reject(new Error('Koneksi terputus, coba lagi'))
        x.send(file)
      })
      await api(`/v1/invitations/${inv.id}/uploads/${r.media_id}/complete`, { method: 'POST' })
      pick(r.media_id)
      await refreshDesigns()
      toast(kind === 'video' ? 'Video terunggah, sedang dikompres…' : 'Desain terunggah, menunggu pemeriksaan tim kami', 'ok')
    } catch (e) {
      toast(e instanceof ApiError ? (e.fields ? Object.values(e.fields)[0] : e.message) : e instanceof Error ? e.message : errMsg(e), 'err')
    } finally { setUp(null) }
  }
  const remove = async (m: Media) => {
    if (!confirm('Hapus file desain ini?')) return
    try {
      await api(`/v1/invitations/${inv.id}/media/${m.id}`, { method: 'DELETE' })
      if (chosen === m.id) setContent((d) => { const n = { ...d }; delete n.custom; return n })
      refreshDesigns()
    } catch (e) { toast(errMsg(e), 'err') }
  }

  const full = designs.length >= 3
  return (
    <section className="card stack" aria-labelledby="design-h">
      <div>
        <h2 id="design-h" style={{ margin: 0 }}>{kind === 'video' ? 'Video undangan Anda' : 'Desain HTML Anda'}</h2>
        <p className="small muted" style={{ margin: '4px 0 0', lineHeight: 1.6 }}>
          {kind === 'video'
            ? 'MP4, MOV atau WebM, maksimal 90 MB & 10 menit. Kami kompres otomatis ke 720p agar ringan dibuka di HP tamu. Tamu melihat sampul dengan namanya, lalu video diputar dengan tombol putar/jeda.'
            : 'Satu file .html, atau .zip berisi index.html beserta CSS, JS, gambar & font (maksimal 20 MB). Tim kami memeriksa desain sebelum tayang, biasanya kurang dari 1×24 jam.'}
        </p>
      </div>
      {errors.custom && <div role="alert" className="errtxt">{errors.custom}</div>}

      <div onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f && !up && !full) upload(f) }}
        style={{ border: `2px dashed ${drag ? 'var(--brand)' : 'var(--line-2)'}`, borderRadius: 14, padding: 20, textAlign: 'center', background: drag ? 'var(--brand-soft)' : 'var(--cream-2)' }}>
        {up ? (
          <div className="stack" style={{ gap: 8, alignItems: 'center' }}>
            <span className="small" style={{ fontWeight: 600 }}>Mengunggah {up.name}… {up.progress}%</span>
            <div style={{ width: '100%', maxWidth: 360, height: 8, borderRadius: 99, background: '#fff', overflow: 'hidden' }} role="progressbar" aria-valuenow={up.progress} aria-valuemin={0} aria-valuemax={100} aria-label="Progres unggah"><div style={{ width: up.progress + '%', height: '100%', background: 'var(--brand)', transition: 'width .2s' }} /></div>
          </div>
        ) : (
          <>
            <button className="btn btn-primary" onClick={() => input.current?.click()} disabled={full}>{kind === 'video' ? 'Pilih video' : 'Pilih file .html / .zip'}</button>
            <div className="tiny muted" style={{ marginTop: 8 }}>{full ? 'Maksimal 3 file. Hapus salah satu untuk mengunggah yang baru.' : 'atau seret file ke sini'}</div>
          </>
        )}
        <input ref={input} type="file" accept={ACCEPT[kind]} hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(f) }} />
      </div>

      {designs.length > 0 && (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {designs.map((m, i) => {
            const on = chosen === m.id
            const st = statusOf(m)
            const href = m.kind === 'site' ? m.preview_url : m.public_path
            return (
              <li key={m.id} className="row" style={{ gap: 12, padding: 12, borderRadius: 12, border: `1.5px solid ${on ? 'var(--brand)' : 'var(--line)'}`, background: on ? 'var(--brand-soft)' : '#fff', flexWrap: 'wrap' }}>
                <div style={{ width: 54, height: 72, borderRadius: 8, overflow: 'hidden', flex: 'none', background: m.kind === 'video' ? '#14110F' : '#2F4A3A', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#E9D3A8' }}>
                  {m.thumb_path ? <img src={m.thumb_path} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span style={{ fontSize: 11, fontWeight: 800 }}>{m.kind === 'video' ? 'VIDEO' : 'HTML'}</span>}
                </div>
                <div style={{ flex: 1, minWidth: 160 }}>
                  <b className="small">Desain {i + 1}{on && ' · dipakai'}</b>
                  <div className="tiny" role="status" style={{ marginTop: 3, color: st.color, fontWeight: 600 }}>{st.busy && <span className="spinner" style={{ width: 10, height: 10, marginRight: 6 }} />}{st.text}</div>
                  {st.note && <div className="tiny muted" style={{ marginTop: 3, lineHeight: 1.5 }}>{st.note}</div>}
                </div>
                <div className="row" style={{ gap: 6 }}>
                  {!on && m.status !== 'rejected' && <button className="btn btn-sm btn-primary" onClick={() => pick(m.id)}>Pakai</button>}
                  {href && m.status === 'ready' && <a className="btn btn-sm btn-ghost" href={href} target="_blank" rel="noopener noreferrer">Buka ↗</a>}
                  {m.status !== 'transcoding' && <button className="btn btn-sm btn-ghost" onClick={() => remove(m)} aria-label={`Hapus desain ${i + 1}`}>Hapus</button>}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <details className="small" style={{ lineHeight: 1.65 }}>
        <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Tips agar desain tampil sempurna</summary>
        {kind === 'video' ? (
          <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
            <li>Format potret (9:16) paling pas di layar HP tamu. Video lanskap tetap tampil utuh dengan bingkai hitam.</li>
            <li>Ekspor 720p atau 1080p sudah cukup; kami kompres ulang menjadi 720p.</li>
            <li>Nama tamu tampil di sampul sebelum video diputar. Tombol RSVP, ucapan & amplop digital muncul di samping video dan di akhir video.</li>
            <li>Isi tanggal acara di bagian Acara agar sampul menampilkan tanggal dan tamu bisa menyimpannya ke kalender.</li>
          </ul>
        ) : (
          <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
            <li>File utama harus bernama <code>index.html</code>, dan semua tautan memakai path relatif (mis. <code>img/foto.jpg</code>, bukan <code>/img/foto.jpg</code> atau <code>C:\…</code>).</li>
            <li>Desain berjalan di lingkungan aman (sandbox): JavaScript, animasi, audio & font jalan; formulir, login, dan akses cookie tidak.</li>
            <li>Nama tamu bisa ditampilkan: baca dari <code>location.hash</code> (<code>#to=Nama%20Tamu</code>), mis. <code>{"decodeURIComponent(location.hash.split('to=')[1] || '')"}</code>.</li>
            <li>RSVP, ucapan & amplop digital kami tambahkan sebagai tombol mengambang di pojok kanan bawah.</li>
            <li>Kami menolak desain yang berisi formulir pembayaran/login, iklan, atau tautan mencurigakan.</li>
          </ul>
        )}
      </details>
    </section>
  )
}

function statusOf(m: Media): { text: string; color: string; busy?: boolean; note?: string } {
  if (m.status === 'processing') return m.kind === 'video' ? { text: 'Dalam antrean kompres…', color: 'var(--muted)', busy: true } : { text: 'Memeriksa isi file…', color: 'var(--muted)', busy: true }
  if (m.status === 'transcoding') return { text: 'Mengompres video… biasanya 1–3 menit', color: 'var(--muted)', busy: true }
  if (m.status === 'rejected') return { text: 'Gagal diproses', color: 'var(--danger)', note: m.reject_reason || undefined }
  if (m.kind === 'video') return { text: 'Siap diterbitkan', color: 'var(--ok)' }
  if (m.review === 'approved') return { text: 'Disetujui, siap diterbitkan', color: 'var(--ok)' }
  if (m.review === 'rejected') return { text: 'Perlu perbaikan', color: 'var(--danger)', note: m.review_note ? `Catatan tim kami: ${m.review_note}` : undefined }
  return { text: 'Menunggu pemeriksaan tim kami (maks. 1×24 jam)', color: 'var(--gold-dark)', note: 'Anda sudah bisa melihat pratinjaunya. Kami kirim email saat disetujui.' }
}
