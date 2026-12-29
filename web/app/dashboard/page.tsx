'use client'
import { pkgName } from '@/lib/pricing'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Shell, Icons } from '@/components/dashboard/Shell'
import { Modal } from '@/components/ui/Modal'
import { MiniCover } from '@/components/invitation/MiniCover'
import { CUSTOM_THEMES, getTheme } from '@/components/invitation/themes'
import { liveTheme, useCatalog } from '@/lib/catalog'
import { api, ApiError, errMsg } from '@/lib/api'
import { longDate } from '@/lib/format'
import { SAMPLE } from '@/lib/sample'
import type { Invitation } from '@/lib/types'
import { useToast } from '@/components/ui/Toast'
import { statusPill } from '@/components/dashboard/status'

export default function DashboardHome() {
  const [list, setList] = useState<Invitation[] | null>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => { api<{ invitations: Invitation[] }>('/v1/invitations').then((r) => setList(r.invitations)).catch(() => setList([])) }, [])
  return (
    <Shell nav={[{ key: 'home', label: 'Undangan saya', icon: Icons.home, href: '/dashboard', active: true, count: list?.length }]}>
      <div className="stack" style={{ maxWidth: 1000, gap: 24 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div>
            <h1 style={{ margin: 0, fontFamily: 'var(--serif)', fontSize: 40 }}>Undangan saya</h1>
            <p className="muted" style={{ margin: '4px 0 0' }}>Buat, edit, dan sebar undangan pernikahan Anda.</p>
          </div>
          <button className="btn btn-primary" onClick={() => setOpen(true)}>+ Buat undangan</button>
        </div>
        {list === null ? (
          <div className="stack">{[0, 1].map((i) => <div key={i} className="skeleton" style={{ height: 150 }} />)}</div>
        ) : list.length === 0 ? (
          <div className="card empty rise" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, padding: '56px 24px' }}>
            <div style={{ display: 'flex', gap: -20 }}>
              {['sage', 'blush', 'pixel'].map((s, i) => (
                <div key={s} style={{ width: 96, borderRadius: 14, overflow: 'hidden', boxShadow: '0 10px 24px rgba(0,0,0,.12)', transform: `rotate(${(i - 1) * 8}deg) translateY(${i === 1 ? -8 : 0}px)`, margin: '0 -10px', position: 'relative', zIndex: i === 1 ? 2 : 1 }}>
                  <MiniCover template={s} content={SAMPLE} />
                </div>
              ))}
            </div>
            <h2 style={{ margin: '10px 0 0', fontFamily: 'var(--serif)', fontSize: 30, color: 'var(--ink)' }}>Belum ada undangan</h2>
            <p style={{ margin: 0, maxWidth: 380, lineHeight: 1.6 }}>Mulai dengan nama mempelai dan pilih tema. Gratis untuk dicoba; bayar saat siap disebar.</p>
            <button className="btn btn-primary" onClick={() => setOpen(true)}>Buat undangan pertama</button>
          </div>
        ) : (
          <div className="stack">
            {list.map((inv, i) => {
              const t = getTheme(inv.template)
              return (
                <Link key={inv.id} href={`/dashboard/${inv.id}`} className="inv-card" style={{ animation: `rise .4s ${i * 0.05}s ease both` }}>
                  <div className="mini-cover" style={{ background: t.thumb.bg }}><MiniCover template={inv.template} content={{ ...SAMPLE, bride: { ...SAMPLE.bride, nickname: inv.bride || 'Mempelai' }, groom: { ...SAMPLE.groom, nickname: inv.groom || 'Mempelai' } }} className="" style={{ position: 'absolute', inset: 0, overflow: 'hidden' }} /></div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0, flex: 1, justifyContent: 'center' }}>
                    <div className="row">{statusPill(inv)}<span className={'pill ' + (inv.package === 'premium' ? 'pill-dark' : 'pill-gray')}>{pkgName(inv.package)}</span></div>
                    <b style={{ fontFamily: 'var(--serif)', fontSize: 28, lineHeight: 1.1 }}>{inv.bride || '—'} &amp; {inv.groom || '—'}</b>
                    <span className="muted small">Tema {t.name}{inv.event_date ? ' · ' + longDate(inv.event_date.slice(0, 10)) : ''}</span>
                    <span className="tiny muted">ikatan.live/i/{inv.slug}</span>
                  </div>
                  <span aria-hidden="true" style={{ alignSelf: 'center', fontSize: 22, color: 'var(--brand)' }}>→</span>
                </Link>
              )
            })}
          </div>
        )}
      </div>
      <CreateModal open={open} onClose={() => setOpen(false)} />
    </Shell>
  )
}

function CreateModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const THEMES = useCatalog()
  const router = useRouter()
  const toast = useToast()
  const [bride, setBride] = useState('')
  const [groom, setGroom] = useState('')
  const [tpl, setTpl] = useState('sage')
  const [busy, setBusy] = useState(false)
  const [fields, setFields] = useState<Record<string, string>>({})
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setFields({})
    try {
      const r = await api<{ invitation: Invitation }>('/v1/invitations', { method: 'POST', body: { bride, groom, template: tpl } })
      router.push(`/dashboard/${r.invitation.id}`)
    } catch (e) {
      if (e instanceof ApiError && e.fields) setFields(e.fields)
      else toast(errMsg(e), 'err')
      setBusy(false)
    }
  }
  return (
    <Modal open={open} onClose={onClose} title="Buat undangan baru" width={640}>
      <form onSubmit={submit} className="stack" style={{ marginTop: 14 }}>
        <div className="grid-2">
          <label className={'field' + (fields.bride ? ' err' : '')}>Panggilan mempelai wanita<input value={bride} onChange={(e) => setBride(e.target.value)} maxLength={60} placeholder="Rani" required />{fields.bride && <span className="errtxt">{fields.bride}</span>}</label>
          <label className={'field' + (fields.groom ? ' err' : '')}>Panggilan mempelai pria<input value={groom} onChange={(e) => setGroom(e.target.value)} maxLength={60} placeholder="Dimas" required />{fields.groom && <span className="errtxt">{fields.groom}</span>}</label>
        </div>
        <div className="field">Tema awal <span className="hint">Bisa diganti kapan saja. Sudah punya desain sendiri? Pilih kartu Video atau HTML di akhir daftar.</span></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))', gap: 10, maxHeight: 300, overflowY: 'auto', padding: 4 }}>
          {[...THEMES, ...CUSTOM_THEMES].map((t) => (
            <button type="button" key={t.slug} onClick={() => setTpl(t.slug)} className={'theme-card' + (tpl === t.slug ? ' selected' : '')} aria-pressed={tpl === t.slug} title={t.name}>
              <MiniCover template={t.slug} content={{ ...SAMPLE, bride: { ...SAMPLE.bride, nickname: bride || 'Rani' }, groom: { ...SAMPLE.groom, nickname: groom || 'Dimas' } }} />
              <span className="tiny" style={{ padding: '6px 8px', fontWeight: 700, display: 'flex', justifyContent: 'space-between' }}>{t.name}{t.tier === 'premium' && <span style={{ color: 'var(--gold-ink)' }}>★</span>}{t.tier === 'custom' && <span style={{ color: 'var(--brand)' }}>Rp15rb</span>}</span>
            </button>
          ))}
        </div>
        {liveTheme(THEMES, getTheme(tpl)).tier === 'premium' && <p className="small" style={{ margin: 0, color: 'var(--gold-dark)' }}>Tema Premium bisa dicoba dan dipratinjau; untuk terbit perlu Paket Premium.</p>}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Batal</button>
          <button className="btn btn-primary" disabled={busy || !bride.trim() || !groom.trim()}>{busy && <span className="spinner" />}Buat &amp; mulai edit</button>
        </div>
      </form>
    </Modal>
  )
}
