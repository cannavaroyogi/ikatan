'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Shell, Icons, useMe } from '@/components/dashboard/Shell'
import { Modal } from '@/components/ui/Modal'
import { api, errMsg } from '@/lib/api'
import { useToast } from '@/components/ui/Toast'

function AccountInner() {
  const me = useMe()
  const toast = useToast()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const del = async () => {
    setBusy(true)
    try {
      await api('/v1/account', { method: 'DELETE', body: { confirm: typed.trim().toLowerCase() } })
      router.replace('/')
    } catch (e) { toast(errMsg(e), 'err'); setBusy(false) }
  }
  if (!me?.user) return null
  return (
    <div className="stack" style={{ maxWidth: 720 }}>
      <h1 style={{ margin: 0, fontFamily: 'var(--serif)', fontSize: 40 }}>Akun &amp; privasi</h1>
      <div className="card stack">
        <h2>Profil</h2>
        <dl style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: '10px 16px', margin: 0, fontSize: 14 }}>
          <dt className="muted">Email</dt><dd style={{ margin: 0 }}>{me.user.email}</dd>
          <dt className="muted">Login via</dt><dd style={{ margin: 0 }}>{me.user.auth_provider === 'google' ? 'Google' : 'Kode email (OTP)'}</dd>
        </dl>
      </div>
      <div className="card stack">
        <h2>Unduh data saya</h2>
        <p className="small muted" style={{ margin: 0, lineHeight: 1.6 }}>Sesuai UU PDP, Anda bisa mengunduh seluruh data: akun, undangan, daftar tamu, RSVP, ucapan, dan transaksi (format JSON).</p>
        <a className="btn btn-ghost" style={{ alignSelf: 'flex-start' }} href="/v1/account/export" download>Unduh data (JSON)</a>
      </div>
      <div className="card stack" style={{ borderColor: '#E3B9AE' }}>
        <h2 style={{ color: 'var(--danger)' }}>Hapus akun</h2>
        <p className="small muted" style={{ margin: 0, lineHeight: 1.6 }}>Menghapus akun beserta semua undangan, tamu, RSVP, ucapan, dan foto. Catatan transaksi disimpan secara anonim untuk keperluan pembukuan.</p>
        <button className="btn btn-danger" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(true)}>Hapus akun…</button>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Hapus akun permanen?">
        <p className="small muted">Ketik email Anda <b style={{ color: 'var(--ink)' }}>{me.user.email}</b> untuk konfirmasi.</p>
        <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Ketik email untuk konfirmasi" autoComplete="off" />
        <div className="row" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
          <button className="btn btn-ghost" onClick={() => setOpen(false)}>Batal</button>
          <button className="btn btn-danger" disabled={typed.trim().toLowerCase() !== me.user.email.toLowerCase() || busy} onClick={del}>{busy && <span className="spinner" />}Hapus akun</button>
        </div>
      </Modal>
    </div>
  )
}

export default function AccountPage() {
  return <Shell nav={[{ key: 'home', label: 'Undangan saya', icon: Icons.home, href: '/dashboard' }]}><AccountInner /></Shell>
}
