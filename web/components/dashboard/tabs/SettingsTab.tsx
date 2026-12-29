'use client'
import { pkgName } from '@/lib/pricing'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import type { EditorCtx } from '../Editor'
import type { Content, Invitation } from '@/lib/types'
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
      <LinkCard inv={inv} setInv={setInv} content={content} />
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
          <dt className="muted">Paket</dt><dd style={{ margin: 0 }}>{inv.paid_at ? pkgName(inv.package) : 'Belum dibayar'}</dd>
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

const MAX_SLUG_CHANGES = 3
const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

/** Change the /i/<slug> link. Old links of a published invitation keep working and redirect to the new one. */
function LinkCard({ inv, setInv, content }: { inv: Invitation; setInv: (i: Invitation) => void; content: Content }) {
  const toast = useToast()
  const [val, setVal] = useState(inv.slug)
  const [check, setCheck] = useState<{ slug: string; available: boolean; reason?: string } | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const published = inv.published_version > 0
  const left = inv.slug_changes_left ?? MAX_SLUG_CHANGES
  const suggestion = [slugify(content.bride.nickname), slugify(content.groom.nickname)].filter(Boolean).join('-')
  const origin = typeof window !== 'undefined' ? window.location.host : 'ikatan.live'
  const norm = slugify(val)
  const changed = norm !== '' && norm !== inv.slug
  const blocked = published && left <= 0

  useEffect(() => { setVal(inv.slug) }, [inv.slug])
  useEffect(() => { // live availability check
    if (!changed) { setCheck(null); return }
    const t = setTimeout(() => {
      api<{ slug: string; available: boolean; reason?: string }>(`/v1/invitations/${inv.id}/slug-check?slug=${encodeURIComponent(norm)}`).then(setCheck).catch(() => setCheck(null))
    }, 350)
    return () => clearTimeout(t)
  }, [norm, changed, inv.id])

  const ok = changed && check?.slug === norm && check.available
  const save = async () => {
    setBusy(true)
    try {
      const r = await api<{ invitation: Invitation; old_slug: string }>(`/v1/invitations/${inv.id}/slug`, { method: 'PUT', body: { slug: norm } })
      setInv(r.invitation)
      setConfirm(false)
      toast(published ? `Tautan diubah. Tautan lama /i/${r.old_slug} otomatis dialihkan ke yang baru.` : 'Tautan diubah', 'ok')
    } catch (e) {
      toast(e instanceof ApiError && e.fields ? Object.values(e.fields)[0] : errMsg(e), 'err')
    } finally { setBusy(false) }
  }

  return (
    <div className="card stack">
      <div>
        <h2 style={{ margin: 0 }}>Tautan undangan</h2>
        <p className="small muted" style={{ margin: '4px 0 0', lineHeight: 1.6 }}>
          Tautan dibuat dari nama saat undangan pertama dibuat dan tidak berubah sendiri saat nama diedit, supaya tautan yang sudah dikirim ke tamu tidak rusak.
          {published ? ` Setelah diubah, tautan lama (termasuk tautan personal tamu) tetap bisa dibuka dan otomatis dialihkan ke yang baru. Sisa perubahan: ${left} dari ${MAX_SLUG_CHANGES}.` : ' Sebelum terbit, tautan bebas diubah.'}
        </p>
      </div>
      <label className={'field' + (check && !check.available && changed ? ' err' : '')}>
        <span>Alamat</span>
        <div className="row" style={{ gap: 0, flexWrap: 'nowrap', border: '1px solid var(--line-2)', borderRadius: 12, overflow: 'hidden', background: '#fff' }}>
          <span className="small muted" style={{ padding: '0 4px 0 14px', whiteSpace: 'nowrap' }}>{origin}/i/</span>
          <input value={val} onChange={(e) => setVal(e.target.value.toLowerCase())} maxLength={40} disabled={blocked} aria-label="Tautan undangan" spellCheck={false} autoCapitalize="none"
            style={{ flex: 1, minWidth: 0, border: 0, outline: 0, padding: '12px 14px 12px 0', fontSize: 15, background: 'transparent' }} />
        </div>
        {changed && norm !== val && <span className="hint">Akan disimpan sebagai <b>{norm}</b></span>}
        {changed && check?.slug === norm && (check.available ? <span className="hint" style={{ color: 'var(--ok)', fontWeight: 600 }}>✓ Tersedia</span> : <span className="errtxt" role="alert">{check.reason}</span>)}
      </label>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {suggestion.length >= 3 && suggestion !== inv.slug && suggestion !== norm && !blocked && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setVal(suggestion)}>Sesuaikan dengan nama: {suggestion}</button>
        )}
        <span className="spacer" />
        {changed && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setVal(inv.slug)}>Batal</button>}
        <button type="button" className="btn btn-primary btn-sm" disabled={!ok || busy || blocked} onClick={() => (published ? setConfirm(true) : save())}>{busy && <span className="spinner" />}Simpan tautan</button>
      </div>
      {blocked && <p className="small" style={{ margin: 0, color: 'var(--danger)' }}>Tautan sudah diubah {MAX_SLUG_CHANGES} kali, batas maksimal untuk undangan yang sudah terbit.</p>}
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Ubah tautan undangan?">
        <p className="muted" style={{ lineHeight: 1.6 }}>
          Tautan baru: <b style={{ color: 'var(--ink)' }}>{origin}/i/{norm}</b><br />
          Tautan lama <b style={{ color: 'var(--ink)' }}>/i/{inv.slug}</b> tetap berfungsi dan otomatis dialihkan, jadi tamu yang sudah menerima undangan tidak terganggu. Untuk kiriman berikutnya, pakai tautan baru dari menu Daftar tamu.
        </p>
        <p className="small muted">Ini memakai 1 dari {left} sisa perubahan tautan.</p>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn btn-ghost" onClick={() => setConfirm(false)}>Batal</button>
          <button className="btn btn-primary" onClick={save} disabled={busy}>{busy && <span className="spinner" />}Ya, ubah tautan</button>
        </div>
      </Modal>
    </div>
  )
}
