'use client'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { COLLECTIONS } from '@/components/invitation/themes'
import { Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { api, ApiError, errMsg } from '@/lib/api'
import { longDate, relTime } from '@/lib/format'

type Tpl = { id: number; slug: string; name: string; tier: 'classic' | 'premium'; collection: string; is_active: boolean }
export type AForm = {
  id: string; token: string; activation_code: string; template: string; template_name: string; package: string
  channel_ref: string; note: string; status: 'open' | 'submitted' | 'cancelled'; failed_attempts: number; locked: boolean
  created_by: string | null; created_at: string; submitted_at: string | null; customer_email: string | null
  invitation_id: string | null; invitation_slug: string | null; invitation_status: string | null; couple: string
  submission?: Sub | null
}
type P = { full_name: string; nickname: string; father: string; mother: string }
type E = { date: string; start: string; end: string; timezone: string; venue: string; address: string; maps_url: string }
type Sub = { email: string; whatsapp: string; groom: P; bride: P; wali: string; akad: E; resepsi: E; photos_url: string; bride_style: string; notes: string }

const formLink = (f: AForm) => `${window.location.origin}/formulir/${f.token}`
const shopeeMessage = (f: AForm) =>
  `Halo Kak, terima kasih sudah memesan undangan digital Ikatan.live 🙏\n\n` +
  `Tema: ${f.template_name} · Paket ${f.package === 'premium' ? 'Premium' : 'Basic'}\n` +
  `Silakan isi data undangan di formulir berikut:\n${formLink(f)}\n\n` +
  `Kode aktivasi: ${f.activation_code}\n\n` +
  `Setelah formulir dikirim, draf undangan langsung kami buat dan kami rapikan untuk Kakak.`

async function copy(text: string, toast: ReturnType<typeof useToast>, what: string) {
  try { await navigator.clipboard.writeText(text); toast(`${what} disalin`, 'ok') } catch { prompt(`Salin ${what.toLowerCase()}:`, text) }
}

const statusPill = (f: AForm) =>
  f.status === 'submitted' ? <span className="pill pill-green">Sudah diisi</span>
    : f.status === 'cancelled' ? <span className="pill pill-gray">Dibatalkan</span>
      : f.locked ? <span className="pill pill-red">Terkunci</span>
        : <span className="pill pill-gold">Menunggu</span>

export function FormsTab() {
  const toast = useToast()
  const [forms, setForms] = useState<AForm[]>([])
  const [tpls, setTpls] = useState<Tpl[]>([])
  const [tmpl, setTmpl] = useState('')
  const [pkg, setPkg] = useState<'basic' | 'premium'>('basic')
  const [ref, setRef] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({})
  const [fresh, setFresh] = useState<AForm | null>(null)
  const [detail, setDetail] = useState<AForm | null>(null)
  const [filter, setFilter] = useState<'all' | 'open' | 'submitted'>('all')

  const load = useCallback(async () => {
    try { setForms((await api<{ forms: AForm[] }>('/v1/admin/forms')).forms) } catch (e) { toast(errMsg(e), 'err') }
  }, [toast])
  useEffect(() => {
    load()
    api<{ templates: Tpl[] }>('/v1/admin/templates').then((r) => setTpls(r.templates.filter((t) => t.is_active))).catch((e) => toast(errMsg(e), 'err'))
  }, [load, toast])

  const chosen = tpls.find((t) => t.slug === tmpl)
  useEffect(() => { if (chosen?.tier === 'premium') setPkg('premium') }, [chosen])

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setFieldErr({})
    try {
      const r = await api<{ form: AForm }>('/v1/admin/forms', { method: 'POST', body: { template: tmpl, package: pkg, channel_ref: ref, note } })
      setFresh(r.form)
      setRef('')
      setNote('')
      load()
    } catch (e) {
      if (e instanceof ApiError && e.fields) setFieldErr(e.fields)
      toast(errMsg(e), 'err')
    } finally { setBusy(false) }
  }
  const act = async (f: AForm, what: 'cancel' | 'new-code') => {
    if (what === 'cancel' && !confirm(`Batalkan formulir ${f.template_name}${f.channel_ref ? ` (${f.channel_ref})` : ''}? Link-nya tidak bisa dipakai lagi.`)) return
    if (what === 'new-code' && !confirm('Buat kode aktivasi baru? Kode lama tidak berlaku lagi.')) return
    try {
      const r = await api<{ form: AForm }>(`/v1/admin/forms/${f.id}/${what}`, { method: 'POST' })
      toast(what === 'cancel' ? 'Formulir dibatalkan' : `Kode baru: ${r.form.activation_code}`, 'ok')
      if (detail?.id === f.id) setDetail({ ...detail, ...r.form })
      load()
    } catch (e) { toast(errMsg(e), 'err') }
  }
  const open = async (f: AForm) => {
    setDetail(f)
    try { setDetail((await api<{ form: AForm }>(`/v1/admin/forms/${f.id}`)).form) } catch (e) { toast(errMsg(e), 'err') }
  }

  const shown = useMemo(() => forms.filter((f) => filter === 'all' || f.status === filter), [forms, filter])
  const counts = useMemo(() => ({ open: forms.filter((f) => f.status === 'open').length, submitted: forms.filter((f) => f.status === 'submitted').length }), [forms])

  return (
    <div className="stack">
      <form className="card stack" onSubmit={create}>
        <div className="card-head" style={{ margin: 0 }}><h2>Buat formulir Shopee</h2><span className="tiny muted">Kirim link + kode ke pembeli lewat chat Shopee</span></div>
        <div className="grid-2">
          <label className={'field' + (fieldErr.template ? ' err' : '')}>Tema
            <select value={tmpl} onChange={(e) => setTmpl(e.target.value)} required>
              <option value="">Pilih tema…</option>
              {COLLECTIONS.map((c) => (
                <optgroup key={c.key} label={c.label}>
                  {tpls.filter((t) => t.collection === c.key).map((t) => <option key={t.slug} value={t.slug}>{String(t.id).padStart(2, '0')} · {t.name}{t.tier === 'premium' ? ' (Premium)' : ''}</option>)}
                </optgroup>
              ))}
            </select>
            {fieldErr.template && <span className="errtxt">{fieldErr.template}</span>}
          </label>
          <label className={'field' + (fieldErr.package ? ' err' : '')}>Paket
            <select value={pkg} onChange={(e) => setPkg(e.target.value as 'basic' | 'premium')}>
              <option value="basic" disabled={chosen?.tier === 'premium'}>Basic · Rp25.000</option>
              <option value="premium">Premium · Rp75.000</option>
            </select>
            {fieldErr.package ? <span className="errtxt">{fieldErr.package}</span> : chosen?.tier === 'premium' ? <span className="hint">Tema ini khusus Premium</span> : null}
          </label>
          <label className="field">No. pesanan Shopee<input value={ref} maxLength={80} onChange={(e) => setRef(e.target.value)} placeholder="2412XXXXXXXX" /><span className="hint">Opsional, untuk mencocokkan pesanan</span></label>
          <label className="field">Catatan internal<input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="Mis. nama akun Shopee pembeli" /></label>
        </div>
        <div><button className="btn btn-primary" disabled={busy || !tmpl}>{busy && <span className="spinner" />}Buat formulir</button></div>
      </form>

      <div className="row">
        {([['all', `Semua (${forms.length})`], ['open', `Menunggu (${counts.open})`], ['submitted', `Sudah diisi (${counts.submitted})`]] as const).map(([k, label]) => (
          <button key={k} className={'btn btn-sm ' + (filter === k ? 'btn-dark' : 'btn-ghost')} onClick={() => setFilter(k)}>{label}</button>
        ))}
        <button className="btn btn-sm btn-ghost" onClick={load} style={{ marginLeft: 'auto' }}>Muat ulang</button>
      </div>

      {shown.length === 0 ? <div className="card empty">Belum ada formulir.</div> : (
        <div className="table-wrap"><table className="tbl">
          <thead><tr><th>Dibuat</th><th>Tema · paket</th><th>No. Shopee</th><th>Kode</th><th>Status</th><th>Pelanggan</th><th /></tr></thead>
          <tbody>{shown.map((f) => (
            <tr key={f.id}>
              <td className="small">{relTime(f.created_at)}<div className="tiny muted">{f.created_by}</div></td>
              <td style={{ fontWeight: 600 }}>{f.template_name}<div className="tiny muted">{f.package === 'premium' ? 'Premium' : 'Basic'}</div></td>
              <td className="small">{f.channel_ref || '—'}{f.note && <div className="tiny muted" style={{ maxWidth: 180, overflowWrap: 'anywhere' }}>{f.note}</div>}</td>
              <td><code style={{ letterSpacing: '.08em' }}>{f.activation_code}</code></td>
              <td>{statusPill(f)}</td>
              <td className="small">{f.couple ? <b>{f.couple}</b> : '—'}{f.customer_email && <div className="tiny muted">{f.customer_email}</div>}</td>
              <td><div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                {f.status === 'open' && <button className="btn btn-ghost btn-sm" onClick={() => copy(shopeeMessage(f), toast, 'Pesan Shopee')}>Salin pesan</button>}
                {f.status === 'submitted' && f.invitation_id && <Link className="btn btn-primary btn-sm" href={`/dashboard/${f.invitation_id}`}>Buka draf</Link>}
                <button className="btn btn-ghost btn-sm" onClick={() => open(f)}>Detail</button>
              </div></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}

      <Modal open={!!fresh} onClose={() => setFresh(null)} title="Formulir siap dikirim" width={560}>
        {fresh && <div className="stack" style={{ marginTop: 12 }}>
          <p className="muted small" style={{ margin: 0 }}>Kirim pesan ini ke pembeli lewat chat Shopee. Formulir hanya bisa dikirim dengan kode aktivasi di bawah.</p>
          <div className="row"><span className="small muted" style={{ width: 70 }}>Link</span><code style={{ flex: 1, overflowWrap: 'anywhere' }}>{formLink(fresh)}</code><button className="btn btn-ghost btn-sm" onClick={() => copy(formLink(fresh), toast, 'Link')}>Salin</button></div>
          <div className="row"><span className="small muted" style={{ width: 70 }}>Kode</span><code style={{ flex: 1, fontSize: 18, letterSpacing: '.15em', fontWeight: 700 }}>{fresh.activation_code}</code><button className="btn btn-ghost btn-sm" onClick={() => copy(fresh.activation_code, toast, 'Kode')}>Salin</button></div>
          <textarea readOnly className="input" value={shopeeMessage(fresh)} style={{ minHeight: 170, fontSize: 13, lineHeight: 1.5 }} />
          <button className="btn btn-primary" onClick={() => copy(shopeeMessage(fresh), toast, 'Pesan Shopee')}>Salin pesan lengkap</button>
        </div>}
      </Modal>

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail ? `Formulir ${detail.template_name}` : ''} width={640}>
        {detail && <FormDetail f={detail} onAct={act} onCopy={(t, w) => copy(t, toast, w)} />}
      </Modal>
    </div>
  )
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return <div style={{ display: 'grid', gridTemplateColumns: '150px minmax(0,1fr)', gap: 12, padding: '7px 0', borderBottom: '1px solid var(--line)', fontSize: 14 }}>
    <span className="muted">{k}</span><span style={{ overflowWrap: 'anywhere' }}>{children || <span className="muted">—</span>}</span>
  </div>
}

function FormDetail({ f, onAct, onCopy }: { f: AForm; onAct: (f: AForm, w: 'cancel' | 'new-code') => void; onCopy: (t: string, what: string) => void }) {
  const s = f.submission
  const ev = (e: E) => e?.date ? <>{longDate(e.date)}, {e.start}{e.end ? `–${e.end}` : ''} {e.timezone}<br />{e.venue}{e.address && <><br /><span className="muted">{e.address}</span></>}{e.maps_url && <><br /><a href={e.maps_url} target="_blank" rel="noopener noreferrer">Buka Maps ↗</a></>}</> : null
  const parents = (p: P) => [p.father, p.mother].filter(Boolean).join(' & ')
  return (
    <div className="stack" style={{ marginTop: 12, gap: 14 }}>
      <div className="row">{statusPill(f)}<span className="small muted">{f.package === 'premium' ? 'Premium' : 'Basic'}{f.channel_ref && ` · Shopee ${f.channel_ref}`} · dibuat {relTime(f.created_at)}</span></div>
      <div>
        <Row k="Link formulir"><code>{formLink(f)}</code></Row>
        <Row k="Kode aktivasi"><code style={{ letterSpacing: '.1em', fontWeight: 700 }}>{f.activation_code}</code>{f.failed_attempts > 0 && <span className="tiny muted"> · {f.failed_attempts}× salah</span>}</Row>
        {f.note && <Row k="Catatan internal">{f.note}</Row>}
      </div>
      {s ? <div>
        <h3 style={{ margin: '4px 0 6px', fontSize: 15 }}>Isian pelanggan <span className="tiny muted">· {f.submitted_at && relTime(f.submitted_at)}</span></h3>
        <Row k="Email">{s.email}</Row>
        <Row k="WhatsApp">{s.whatsapp && <a href={`https://wa.me/${s.whatsapp.replace(/\D/g, '').replace(/^0/, '62')}`} target="_blank" rel="noopener noreferrer">{s.whatsapp} ↗</a>}</Row>
        <Row k="Mempelai pria"><b>{s.groom.full_name}</b> ({s.groom.nickname}){parents(s.groom) && <><br /><span className="muted">Orang tua: {parents(s.groom)}</span></>}</Row>
        <Row k="Mempelai wanita"><b>{s.bride.full_name}</b> ({s.bride.nickname}){parents(s.bride) && <><br /><span className="muted">Orang tua: {parents(s.bride)}</span></>}</Row>
        {s.bride_style && <Row k="Gaya ilustrasi">{s.bride_style === 'hijab' ? 'Berhijab' : 'Veil'}</Row>}
        <Row k="Wali nikah">{s.wali}</Row>
        <Row k="Akad">{ev(s.akad)}</Row>
        <Row k="Resepsi">{ev(s.resepsi)}</Row>
        <Row k="Link foto">{s.photos_url && <a href={s.photos_url} target="_blank" rel="noopener noreferrer">{s.photos_url}</a>}</Row>
        <Row k="Catatan">{s.notes && <span style={{ whiteSpace: 'pre-wrap' }}>{s.notes}</span>}</Row>
      </div> : f.status === 'open' && <p className="muted small" style={{ margin: 0 }}>Pembeli belum mengisi formulir.</p>}
      <div className="row">
        {f.invitation_id && <Link className="btn btn-primary btn-sm" href={`/dashboard/${f.invitation_id}`}>Buka draf undangan</Link>}
        {f.status === 'open' && <>
          <button className="btn btn-ghost btn-sm" onClick={() => onCopy(shopeeMessage(f), 'Pesan Shopee')}>Salin pesan</button>
          <button className="btn btn-ghost btn-sm" onClick={() => onAct(f, 'new-code')}>Kode baru</button>
          <button className="btn btn-danger btn-sm" onClick={() => onAct(f, 'cancel')}>Batalkan</button>
        </>}
      </div>
    </div>
  )
}
