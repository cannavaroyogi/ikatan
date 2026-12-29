'use client'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { Logo } from '@/components/ui/Logo'
import { MiniCover } from '@/components/invitation/MiniCover'
import { HIJAB_DEFAULT, getTheme } from '@/components/invitation/themes'
import { api, ApiError, errMsg } from '@/lib/api'
import { SAMPLE } from '@/lib/sample'
import type { Content } from '@/lib/types'

type FormInfo = {
  template: { slug: string; name: string; tier: string; collection: string }
  package: { code: string; name: string }
  status: 'open' | 'submitted' | 'cancelled'
  locked: boolean
}
type Person = { full_name: string; nickname: string; father: string; mother: string }
type Ev = { date: string; start: string; end: string; timezone: string; venue: string; address: string; maps_url: string }
type Values = {
  email: string; whatsapp: string; groom: Person; bride: Person; wali: string
  akad: Ev; resepsi: Ev; photos_url: string; bride_style: '' | 'veil' | 'hijab'; notes: string
}

const person = (): Person => ({ full_name: '', nickname: '', father: '', mother: '' })
const ev = (): Ev => ({ date: '', start: '', end: '', timezone: 'WIB', venue: '', address: '', maps_url: '' })
const empty = (): Values => ({ email: '', whatsapp: '', groom: person(), bride: person(), wali: '', akad: ev(), resepsi: ev(), photos_url: '', bride_style: '', notes: '' })

export default function OrderForm({ token }: { token: string }) {
  const storeKey = 'ikatan-form:' + token
  const [info, setInfo] = useState<FormInfo | null>(null)
  const [missing, setMissing] = useState(false)
  const [v, setV] = useState<Values>(empty)
  const [code, setCode] = useState('')
  const [agree, setAgree] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<string | null>(null)

  useEffect(() => {
    api<{ form: FormInfo }>(`/v1/forms/${encodeURIComponent(token)}`).then((r) => setInfo(r.form)).catch((e) => {
      if (e instanceof ApiError && e.status === 404) setMissing(true)
      else setMsg(errMsg(e))
    })
    try { // restore what the buyer typed earlier (e.g. while waiting for the activation code)
      const saved = localStorage.getItem(storeKey)
      if (saved) setV({ ...empty(), ...JSON.parse(saved) })
    } catch { /* ignore */ }
  }, [token, storeKey])
  useEffect(() => {
    if (done) return
    const t = setTimeout(() => { try { localStorage.setItem(storeKey, JSON.stringify(v)) } catch { /* ignore */ } }, 400)
    return () => clearTimeout(t)
  }, [v, storeKey, done])

  const set = (path: string, value: string) => setV((cur) => {
    const next = structuredClone(cur) as any
    const keys = path.split('.')
    let o = next
    for (const k of keys.slice(0, -1)) o = o[k]
    o[keys[keys.length - 1]] = value
    return next
  })
  const get = (path: string): string => path.split('.').reduce((o: any, k) => o?.[k], v) ?? ''

  const isIllus = !!info && getTheme(info.template.slug).family === 'illus'
  const preview: Content = useMemo(() => ({
    ...SAMPLE,
    bride: { ...SAMPLE.bride, nickname: v.bride.nickname || SAMPLE.bride.nickname },
    groom: { ...SAMPLE.groom, nickname: v.groom.nickname || SAMPLE.groom.nickname },
    events: SAMPLE.events.map((e, i) => (i === 0 && v.akad.date ? { ...e, date: v.akad.date } : e)),
    bride_style: v.bride_style || undefined,
  }), [v])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setMsg('')
    setErrors({})
    setBusy(true)
    try {
      const r = await api<{ email: string }>(`/v1/forms/${encodeURIComponent(token)}/submit`, { method: 'POST', body: { ...v, code, agree } })
      try { localStorage.removeItem(storeKey) } catch { /* ignore */ }
      setDone(r.email)
      window.scrollTo({ top: 0 })
    } catch (e) {
      if (e instanceof ApiError && e.fields) {
        setErrors(e.fields)
        setMsg(Object.keys(e.fields).length === 1 && e.fields.code ? '' : `${Object.keys(e.fields).length} isian perlu diperbaiki (ditandai merah).`)
        const first = document.querySelector<HTMLElement>(`[name="${Object.keys(e.fields)[0]}"]`)
        first?.focus()
      } else {
        setMsg(errMsg(e))
        if (e instanceof ApiError && ['FORM_SUBMITTED', 'FORM_CLOSED', 'FORM_LOCKED'].includes(e.code)) {
          setInfo((i) => (i ? { ...i, status: e.code === 'FORM_SUBMITTED' ? 'submitted' : e.code === 'FORM_CLOSED' ? 'cancelled' : i.status, locked: e.code === 'FORM_LOCKED' || i.locked } : i))
        }
      }
    } finally { setBusy(false) }
  }

  const F = ({ path, label, hint, type = 'text', placeholder, required, max, area }: { path: string; label: string; hint?: string; type?: string; placeholder?: string; required?: boolean; max?: number; area?: boolean }) => (
    <label className={'field' + (errors[path] ? ' err' : '')}>
      <span>{label}{required && <span aria-hidden="true" style={{ color: 'var(--danger)' }}> *</span>}</span>
      {area
        ? <textarea name={path} value={get(path)} maxLength={max} placeholder={placeholder} onChange={(e) => set(path, e.target.value)} />
        : <input name={path} type={type} value={get(path)} maxLength={max} placeholder={placeholder} required={required} onChange={(e) => set(path, e.target.value)}
            inputMode={type === 'tel' ? 'tel' : type === 'email' ? 'email' : undefined} autoComplete={type === 'email' ? 'email' : type === 'tel' ? 'tel' : 'off'} />}
      {errors[path] ? <span className="errtxt" role="alert">{errors[path]}</span> : hint ? <span className="hint">{hint}</span> : null}
    </label>
  )
  const Tz = ({ path }: { path: string }) => (
    <label className={'field' + (errors[path] ? ' err' : '')}>Zona waktu
      <select name={path} value={get(path)} onChange={(e) => set(path, e.target.value)}><option>WIB</option><option>WITA</option><option>WIT</option></select>
    </label>
  )
  const PersonFields = ({ k, who, child }: { k: 'groom' | 'bride'; who: string; child: string }) => (
    <section className="card stack">
      <h2>Mempelai {who}</h2>
      <div className="form-grid">
        {F({ path: `${k}.full_name`, label: 'Nama lengkap', required: true, max: 60, placeholder: k === 'groom' ? 'Dimas Pratama, S.T.' : 'Rani Maharani, S.Pd.' })}
        {F({ path: `${k}.nickname`, label: 'Nama panggilan', required: true, max: 60, placeholder: k === 'groom' ? 'Dimas' : 'Rani', hint: 'Tampil besar di sampul undangan' })}
        {F({ path: `${k}.father`, label: 'Nama ayah / wali', max: 50, placeholder: 'Bapak H. Ahmad Fauzi' })}
        {F({ path: `${k}.mother`, label: 'Nama ibu', max: 50, placeholder: 'Ibu Siti Aminah' })}
      </div>
      <p className="tiny muted" style={{ margin: 0 }}>Ditulis di undangan sebagai &ldquo;{child} dari …&rdquo;. Tulis lengkap dengan sapaan & gelar sesuai keinginan.</p>
    </section>
  )
  const EventFields = ({ k, title, optional }: { k: 'akad' | 'resepsi'; title: string; optional?: boolean }) => (
    <section className="card stack">
      <div className="card-head" style={{ margin: 0 }}><h2>{title}</h2>{optional && <span className="pill pill-gray">Opsional</span>}</div>
      <div className="form-grid">
        {F({ path: `${k}.date`, label: 'Tanggal', type: 'date', required: !optional })}
        {F({ path: `${k}.start`, label: 'Jam mulai', type: 'time', required: !optional })}
        {F({ path: `${k}.end`, label: 'Jam selesai', type: 'time', hint: 'Kosongkan jika "sampai selesai"' })}
        {Tz({ path: `${k}.timezone` })}
      </div>
      {F({ path: `${k}.venue`, label: 'Nama tempat', required: !optional, max: 120, placeholder: k === 'akad' ? 'Masjid Al-Ikhlas' : 'Gedung Graha Sabha' })}
      {F({ path: `${k}.address`, label: 'Alamat', max: 200, placeholder: 'Jl. Merdeka No. 10, Bandung' })}
      {F({ path: `${k}.maps_url`, label: 'Link Google Maps', type: 'url', max: 500, placeholder: 'https://maps.app.goo.gl/…', hint: 'Buka Google Maps → pilih lokasi → Bagikan → Salin link' })}
      {k === 'akad' && F({ path: 'wali', label: 'Nama wali nikah', max: 60, placeholder: 'Bapak Budi Santoso', hint: 'Opsional. Untuk catatan admin, tidak wajib tampil di undangan' })}
    </section>
  )

  const shell = (body: React.ReactNode) => (
    <div style={{ minHeight: '100dvh', background: 'var(--cream)' }}>
      <header style={{ padding: '24px 24px 0', maxWidth: 1100, margin: '0 auto' }}><Logo /></header>
      <main style={{ maxWidth: 1100, margin: '0 auto', padding: '24px 24px 64px' }}>{body}</main>
    </div>
  )
  const notice = (title: string, text: React.ReactNode) => shell(
    <div className="card stack rise" style={{ maxWidth: 560, margin: '40px auto', textAlign: 'center', padding: 36 }}>
      <h1 style={{ fontFamily: 'var(--serif)', fontSize: 36, margin: 0, lineHeight: 1.1 }}>{title}</h1>
      <div className="muted" style={{ lineHeight: 1.7 }}>{text}</div>
    </div>
  )

  if (missing) return notice('Formulir tidak ditemukan', <p style={{ margin: 0 }}>Periksa lagi link dari admin di chat Shopee.</p>)
  if (done) return notice('Terima kasih! Data sudah kami terima', <>
    <p style={{ margin: '0 0 12px' }}>Draf undanganmu sudah dibuat. Admin kami akan merapikan dan mengabari lewat chat Shopee.</p>
    <p style={{ margin: '0 0 20px' }}>Kamu juga bisa melihat dan mengedit sendiri dengan masuk memakai email <b style={{ color: 'var(--ink)' }}>{done}</b>.</p>
    <Link href="/masuk" className="btn btn-primary">Masuk ke dashboard</Link>
  </>)
  if (!info) return shell(<p className="muted">{msg || <><span className="spinner" /> Memuat formulir…</>}</p>)
  if (info.status === 'submitted') return notice('Formulir sudah dikirim', <p style={{ margin: 0 }}>Data untuk formulir ini sudah kami terima. Hubungi admin lewat chat Shopee bila ada perubahan.</p>)
  if (info.status === 'cancelled') return notice('Formulir tidak aktif', <p style={{ margin: 0 }}>Formulir ini sudah dibatalkan. Hubungi admin lewat chat Shopee.</p>)

  const premium = info.package.code === 'premium'
  return shell(
    <div className="editor-grid">
      <form onSubmit={submit} className="stack" noValidate>
        <div>
          <p className="tiny muted" style={{ margin: '0 0 6px', letterSpacing: '.12em', textTransform: 'uppercase', fontWeight: 700 }}>Formulir pemesanan</p>
          <h1 style={{ fontFamily: 'var(--serif)', fontSize: 'clamp(32px, 5vw, 44px)', lineHeight: 1.05, margin: '0 0 10px' }}>Data undangan pernikahan</h1>
          <div className="row">
            <span className="pill pill-dark">Tema {info.template.name}</span>
            <span className={'pill ' + (premium ? 'pill-gold' : 'pill-green')}>{info.package.name}</span>
            <Link href={`/tema/${info.template.slug}`} target="_blank" className="small">Lihat contoh tema ↗</Link>
          </div>
          <p className="muted" style={{ margin: '14px 0 0', lineHeight: 1.6 }}>
            Isi data di bawah, lalu kirim dengan <b>kode aktivasi</b> yang diberikan admin di chat Shopee setelah pembayaranmu dikonfirmasi.
            Isianmu tersimpan otomatis di perangkat ini, jadi aman diisi sambil menunggu kode.
          </p>
        </div>

        <section className="card stack">
          <h2>Kontak</h2>
          <div className="form-grid">
            {F({ path: 'email', label: 'Email', type: 'email', required: true, placeholder: 'nama@email.com', hint: 'Untuk masuk & melihat undanganmu' })}
            {F({ path: 'whatsapp', label: 'Nomor WhatsApp', type: 'tel', required: true, placeholder: '0812 3456 7890' })}
          </div>
        </section>

        {PersonFields({ k: 'groom', who: 'pria', child: 'Putra' })}
        {PersonFields({ k: 'bride', who: 'wanita', child: 'Putri' })}
        {isIllus && (
          <section className="card stack">
            <h2>Gaya ilustrasi mempelai wanita</h2>
            <div className="row" role="radiogroup">
              {([['hijab', 'Berhijab'], ['veil', 'Tanpa hijab (veil)']] as const).map(([val, label]) => (
                <label key={val} className="check" style={{ marginRight: 16 }}>
                  <input type="radio" name="bride_style" checked={(v.bride_style || (HIJAB_DEFAULT.has(info.template.slug) ? 'hijab' : 'veil')) === val} onChange={() => set('bride_style', val)} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </section>
        )}
        {EventFields({ k: 'akad', title: 'Akad nikah / pemberkatan' })}
        {EventFields({ k: 'resepsi', title: 'Resepsi', optional: true })}

        <section className="card stack">
          <h2>Foto & catatan</h2>
          {F({ path: 'photos_url', label: 'Link folder foto', type: 'url', max: 500, placeholder: 'https://drive.google.com/drive/folders/…',
            hint: 'Google Drive, Dropbox, dll. Atur akses ke "Siapa saja yang memiliki link". Boleh menyusul lewat chat Shopee.' })}
          {F({ path: 'notes', label: 'Catatan untuk admin', area: true, max: 1000, placeholder: 'Mis. foto mana untuk sampul, lagu yang diinginkan, rekening amplop digital, dll.' })}
        </section>

        <section className="card stack" style={{ borderColor: 'var(--gold)' }}>
          <h2>Kode aktivasi</h2>
          <label className={'field' + (errors.code ? ' err' : '')}>
            <span>Kode dari admin<span aria-hidden="true" style={{ color: 'var(--danger)' }}> *</span></span>
            <input name="code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="XXXX-XXXX" autoComplete="off" maxLength={12}
              style={{ letterSpacing: '.2em', fontWeight: 700, fontSize: 18, maxWidth: 260 }} disabled={info.locked} />
            {errors.code ? <span className="errtxt" role="alert">{errors.code}</span>
              : <span className="hint">{info.locked ? 'Formulir terkunci karena terlalu banyak kode salah. Minta kode baru ke admin.' : 'Dikirim admin lewat chat Shopee setelah pembayaran dikonfirmasi.'}</span>}
          </label>
          <label className={'check' + (errors.agree ? ' err' : '')}>
            <input name="agree" type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>Data di atas benar, dan saya setuju dengan <Link href="/syarat" target="_blank">syarat layanan</Link> serta <Link href="/privasi" target="_blank">kebijakan privasi</Link>.</span>
          </label>
          {errors.agree && <span className="errtxt" role="alert" style={{ color: 'var(--danger)', fontSize: 12 }}>{errors.agree}</span>}
          {msg && <p role="alert" style={{ margin: 0, color: 'var(--danger)', fontSize: 14, fontWeight: 600 }}>{msg}</p>}
          <button className="btn btn-primary btn-block" disabled={busy || info.locked} style={{ minHeight: 52 }}>{busy && <span className="spinner" />}Kirim data undangan</button>
        </section>
      </form>

      <aside style={{ position: 'sticky', top: 24 }} className="form-preview">
        <div style={{ width: '100%', maxWidth: 300, margin: '0 auto', aspectRatio: '390 / 844', borderRadius: 36, background: '#1F2A24', padding: 9, boxShadow: '0 24px 50px rgba(31,42,36,.25)' }}>
          <MiniCover template={info.template.slug} content={preview} className="" style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 28, overflow: 'hidden' }} />
        </div>
        <p className="tiny muted" style={{ textAlign: 'center', margin: '12px 0 0' }}>Pratinjau sampul tema {info.template.name}. Foto contoh akan diganti dengan fotomu.</p>
      </aside>
    </div>
  )
}
