'use client'
// Review of "Desain Sendiri · HTML" uploads: nothing a customer uploads as HTML goes live before an admin opens it.
import { useCallback, useEffect, useState } from 'react'
import { api, errMsg } from '@/lib/api'
import { relTime } from '@/lib/format'
import { useToast } from '@/components/ui/Toast'
import { Modal } from '@/components/ui/Modal'

type Site = { id: string; invitation_id: string; invitation_slug: string; couple: string; owner_email: string; size_bytes: number; files: number; review: 'pending' | 'approved' | 'rejected'; review_note: string | null; created_at: string; reviewed_at: string | null; preview_url: string }

const CHECKS = [
  'Isinya undangan pernikahan (bukan toko, iklan, atau situs lain)',
  'Tidak ada formulir login, pembayaran, atau permintaan data pribadi',
  'Tidak mengalihkan ke situs lain secara otomatis & tautan keluar wajar',
  'Tidak ada konten SARA, pornografi, atau melanggar hak cipta yang jelas',
]

export function SitesTab() {
  const toast = useToast()
  const [all, setAll] = useState(false)
  const [rows, setRows] = useState<Site[] | null>(null)
  const [open, setOpen] = useState<Site | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(async () => {
    try { setRows((await api<{ sites: Site[] }>('/v1/admin/sites' + (all ? '?status=all' : ''))).sites) } catch (e) { toast(errMsg(e), 'err') }
  }, [all, toast])
  useEffect(() => { load() }, [load])

  const decide = async (approve: boolean) => {
    if (!open) return
    setBusy(true)
    try {
      await api(`/v1/admin/sites/${open.id}/${approve ? 'approve' : 'reject'}`, { method: 'POST', body: { note } })
      toast(approve ? 'Desain disetujui, pemilik diberi tahu lewat email' : 'Desain ditolak, catatan dikirim ke pemilik', 'ok')
      setOpen(null); setNote(''); load()
    } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
  }

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <p className="small muted" style={{ margin: 0, maxWidth: 680, lineHeight: 1.6 }}>Desain HTML dari Paket Desain Sendiri. Buka pratinjau (berjalan di sandbox, aman dibuka), cek daftar di bawah, lalu setujui atau tolak dengan catatan. Pemilik bisa menerbitkan setelah disetujui.</p>
        <label className="switch"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /><span className="track" />Tampilkan 30 hari terakhir</label>
      </div>
      <div className="table-wrap"><table className="tbl">
        <thead><tr><th>Undangan</th><th>Pemilik</th><th>Isi</th><th>Diunggah</th><th>Status</th><th /></tr></thead>
        <tbody>
          {rows === null ? <tr><td colSpan={6} className="muted">Memuat…</td></tr>
            : rows.length === 0 ? <tr><td colSpan={6} className="muted">{all ? 'Belum ada desain HTML.' : 'Tidak ada desain yang menunggu pemeriksaan.'}</td></tr>
              : rows.map((s) => (
                <tr key={s.id}>
                  <td style={{ fontWeight: 600 }}>{s.couple}<div className="tiny muted">{s.invitation_slug}</div></td>
                  <td className="small">{s.owner_email}</td>
                  <td className="small">{s.files} file · {(s.size_bytes / 1048576).toFixed(1)} MB</td>
                  <td className="small">{relTime(s.created_at)}</td>
                  <td><span className={'pill ' + (s.review === 'approved' ? 'pill-green' : s.review === 'rejected' ? 'pill-gray' : 'pill-gold')}>{s.review === 'approved' ? 'Disetujui' : s.review === 'rejected' ? 'Ditolak' : 'Menunggu'}</span></td>
                  <td><button className="btn btn-sm btn-primary" onClick={() => { setOpen(s); setNote(s.review_note || '') }}>Periksa</button></td>
                </tr>
              ))}
        </tbody>
      </table></div>

      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? `Periksa desain ${open.couple}` : ''} width={980}>
        {open && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 390px) minmax(0, 1fr)', gap: 20, marginTop: 12 }} className="review-grid">
            <div style={{ height: 640, borderRadius: 18, overflow: 'hidden', border: '8px solid #1F2A24', background: '#fff' }}>
              <iframe src={open.preview_url} title="Pratinjau desain" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-modals" referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', border: 0 }} />
            </div>
            <div className="stack">
              <a className="btn btn-ghost btn-sm" href={open.preview_url} target="_blank" rel="noopener noreferrer" style={{ alignSelf: 'flex-start' }}>Buka di tab baru ↗</a>
              <ul className="small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>{CHECKS.map((c) => <li key={c}>{c}</li>)}</ul>
              <label className="field">Catatan untuk pemilik <span className="hint">Wajib jika ditolak. Dikirim lewat email.</span>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={4} placeholder="Mis. gambar latar tidak muncul karena memakai path C:\…, mohon pakai path relatif." />
              </label>
              <div className="row" style={{ justifyContent: 'flex-end' }}>
                <button className="btn btn-ghost" onClick={() => decide(false)} disabled={busy || !note.trim()}>Tolak</button>
                <button className="btn btn-primary" onClick={() => decide(true)} disabled={busy}>{busy && <span className="spinner" />}Setujui</button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
