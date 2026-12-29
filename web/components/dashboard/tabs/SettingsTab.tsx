'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { EditorCtx } from '../Editor'
import type { Invitation } from '@/lib/types'
import { api, ApiError, errMsg } from '@/lib/api'
import { useToast } from '@/components/ui/Toast'
import { Modal } from '@/components/ui/Modal'
import { longDate } from '@/lib/format'

export function SettingsTab({ inv, setInv, content, onPremiumNeeded }: EditorCtx & { onPremiumNeeded: () => void }) {
  const toast = useToast()
  const router = useRouter()
  const [delOpen, setDelOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const togglePrivate = async (v: boolean) => {
    if (inv.package !== 'premium') { onPremiumNeeded(); return }
    try {
      const r = await api<{ invitation: Invitation }>(`/v1/invitations/${inv.id}/settings`, { method: 'PATCH', body: { is_private: v } })
      setInv(r.invitation)
      toast(v ? 'Undangan kini privat' : 'Undangan kini publik', 'ok')
    } catch (e) {
      if (e instanceof ApiError && e.code === 'FEATURE_REQUIRES_PREMIUM') onPremiumNeeded()
      else toast(errMsg(e), 'err')
    }
  }
  const confirmWord = inv.slug
  const del = async () => {
    setBusy(true)
    try {
      await api(`/v1/invitations/${inv.id}`, { method: 'DELETE' })
      toast('Undangan dihapus', 'ok')
      router.replace('/dashboard')
    } catch (e) { toast(errMsg(e), 'err'); setBusy(false) }
  }
  return (
    <div className="stack" style={{ maxWidth: 760 }}>
      <div className="card stack">
        <h2>Akses undangan</h2>
        <label className="switch" style={{ alignItems: 'flex-start' }}>
          <input type="checkbox" checked={inv.is_private} onChange={(e) => togglePrivate(e.target.checked)} /><span className="track" style={{ marginTop: 2 }} />
          <span>Undangan privat {inv.package !== 'premium' && <span className="pill pill-gold" style={{ marginLeft: 6 }}>Premium</span>}
            <span className="small muted" style={{ display: 'block', fontWeight: 400, marginTop: 2 }}>Hanya tamu dengan tautan personal yang bisa membuka. Tautan umum menampilkan pesan &quot;khusus tamu terdaftar&quot;.</span></span>
        </label>
      </div>
      <div className="card stack">
        <h2>Info</h2>
        <dl style={{ display: 'grid', gridTemplateColumns: '160px 1fr', gap: '10px 16px', margin: 0, fontSize: 14 }}>
          <dt className="muted">Alamat</dt><dd style={{ margin: 0 }}>/i/{inv.slug}</dd>
          <dt className="muted">Paket</dt><dd style={{ margin: 0 }}>{inv.paid_at ? (inv.package === 'premium' ? 'Premium' : 'Basic') : 'Belum dibayar'}</dd>
          <dt className="muted">Versi terbit</dt><dd style={{ margin: 0 }}>{inv.published_version || '—'}{inv.published_at ? ` · ${new Date(inv.published_at).toLocaleString('id-ID')}` : ''}</dd>
          <dt className="muted">Tanggal acara</dt><dd style={{ margin: 0 }}>{content.events[0]?.date ? longDate(content.events[0].date) : '—'}</dd>
          <dt className="muted">Aktif sampai</dt><dd style={{ margin: 0 }}>{inv.expires_at ? new Date(inv.expires_at).toLocaleDateString('id-ID', { dateStyle: 'long' }) : '3 bulan setelah acara'}</dd>
        </dl>
      </div>
      <div className="card stack" style={{ borderColor: '#E3B9AE' }}>
        <h2 style={{ color: 'var(--danger)' }}>Hapus undangan</h2>
        <p className="small muted" style={{ margin: 0 }}>Menghapus undangan beserta daftar tamu, RSVP, ucapan, dan foto. Tidak bisa dibatalkan.</p>
        <button className="btn btn-danger" style={{ alignSelf: 'flex-start' }} onClick={() => setDelOpen(true)}>Hapus undangan…</button>
      </div>
      <Modal open={delOpen} onClose={() => setDelOpen(false)} title="Hapus undangan permanen?">
        <p className="muted small" style={{ lineHeight: 1.6 }}>Ketik <b style={{ color: 'var(--ink)' }}>{confirmWord}</b> untuk konfirmasi.</p>
        <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Ketik slug untuk konfirmasi" />
        <div className="row" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
          <button className="btn btn-ghost" onClick={() => setDelOpen(false)}>Batal</button>
          <button className="btn btn-danger" disabled={typed !== confirmWord || busy} onClick={del}>{busy && <span className="spinner" />}Hapus permanen</button>
        </div>
      </Modal>
    </div>
  )
}
