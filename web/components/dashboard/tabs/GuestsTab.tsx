'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { EditorCtx } from '../Editor'
import type { Guest } from '@/lib/types'
import { api, ApiError, errMsg } from '@/lib/api'
import { useToast } from '@/components/ui/Toast'
import { Modal } from '@/components/ui/Modal'
import { longDate, primaryEvent } from '@/lib/format'

const DEFAULT_MSG = `Kepada Yth.
Bapak/Ibu/Saudara/i *{nama}*

Tanpa mengurangi rasa hormat, kami mengundang Anda untuk hadir di acara pernikahan kami:

*{mempelai}*
{tanggal}

Info lengkap & konfirmasi kehadiran:
{link}

Merupakan suatu kehormatan bagi kami apabila Anda berkenan hadir dan memberikan doa restu.
Terima kasih.`

export function GuestsTab({ inv, content, goto }: EditorCtx) {
  const toast = useToast()
  const [guests, setGuests] = useState<Guest[] | null>(null)
  const [publicLink, setPublicLink] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | 'unsent' | 'sent' | 'rsvp'>('all')
  const [importOpen, setImportOpen] = useState(false)
  const [msgOpen, setMsgOpen] = useState(false)
  const [tpl, setTpl] = useState(DEFAULT_MSG)
  const [copied, setCopied] = useState<string | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)

  useEffect(() => { const s = localStorage.getItem('ikatan_wa_tpl'); if (s) setTpl(s) }, [])
  const load = useCallback(async () => {
    const r = await api<{ guests: Guest[]; public_link: string }>(`/v1/invitations/${inv.id}/guests`)
    setGuests(r.guests)
    setPublicLink(r.public_link)
  }, [inv.id])
  useEffect(() => { load().catch((e) => toast(errMsg(e), 'err')) }, [load, toast])

  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setFields({})
    try {
      const r = await api<{ guest: Guest }>(`/v1/invitations/${inv.id}/guests`, { method: 'POST', body: { name, phone } })
      setGuests((g) => [...(g || []), { ...r.guest, attending: null, pax: null }])
      setName('')
      setPhone('')
      nameRef.current?.focus()
    } catch (e) {
      if (e instanceof ApiError && e.fields) setFields(e.fields)
      else toast(errMsg(e), 'err')
    } finally { setBusy(false) }
  }
  const del = async (g: Guest) => {
    if (!confirm(`Hapus ${g.name} dari daftar tamu?`)) return
    setGuests((x) => x?.filter((y) => y.id !== g.id) || null)
    await api(`/v1/invitations/${inv.id}/guests/${g.id}`, { method: 'DELETE' }).catch((e) => { toast(errMsg(e), 'err'); load() })
  }
  const markSent = async (g: Guest) => {
    setGuests((x) => x?.map((y) => (y.id === g.id ? { ...y, sent_at: new Date().toISOString() } : y)) || null)
    api(`/v1/invitations/${inv.id}/guests/${g.id}/sent`, { method: 'POST' }).catch(() => {})
  }
  const message = (g: Guest) => {
    const e = primaryEvent(content)
    return tpl.replaceAll('{nama}', g.name).replaceAll('{mempelai}', `${content.bride.nickname} & ${content.groom.nickname}`)
      .replaceAll('{tanggal}', e?.date ? longDate(e.date) : '').replaceAll('{link}', g.link)
  }
  const wa = (g: Guest) => {
    const url = `https://wa.me/${g.phone || ''}?text=${encodeURIComponent(message(g))}`
    window.open(url, '_blank', 'noopener')
    markSent(g)
  }
  const copy = async (g: Guest) => {
    await navigator.clipboard.writeText(g.link).catch(() => {})
    setCopied(g.id)
    setTimeout(() => setCopied(null), 1500)
  }

  const shown = useMemo(() => (guests || []).filter((g) => {
    if (q && !g.name.toLowerCase().includes(q.toLowerCase())) return false
    if (filter === 'unsent') return !g.sent_at
    if (filter === 'sent') return !!g.sent_at
    if (filter === 'rsvp') return g.attending !== null
    return true
  }), [guests, q, filter])
  const sentCount = guests?.filter((g) => g.sent_at).length || 0

  return (
    <div className="stack">
      {inv.status !== 'active' && (
        <div className="quota basic">
          <div style={{ flex: 1, minWidth: 220 }}><b>Undangan belum terbit</b><div className="small muted">Anda bisa menyiapkan daftar tamu sekarang. Tautan baru bisa dibuka tamu setelah undangan diterbitkan.</div></div>
          <button className="btn btn-primary btn-sm" onClick={() => goto(inv.paid_at ? 'edit' : 'bayar')}>{inv.paid_at ? 'Ke editor' : 'Bayar & terbitkan'}</button>
        </div>
      )}
      <div className="stats">
        <div className="stat"><b>{guests?.length ?? '—'}</b><span>Total tamu</span></div>
        <div className="stat"><b>{sentCount}</b><span>Sudah dikirim</span></div>
        <div className="stat"><b>{guests?.filter((g) => g.attending).length ?? 0}</b><span>Konfirmasi hadir</span></div>
      </div>

      <div className="card">
        <div className="card-head"><h2>Tambah tamu</h2>
          <div className="row"><button className="btn btn-ghost btn-sm" onClick={() => setImportOpen(true)}>Impor CSV</button><button className="btn btn-ghost btn-sm" onClick={() => setMsgOpen(true)}>Atur pesan WhatsApp</button></div>
        </div>
        <form onSubmit={add} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr) auto', gap: 10, alignItems: 'start' }} className="guest-form">
          <label className={'field' + (fields.name ? ' err' : '')}><span className="sr-only">Nama tamu</span><input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama tamu (mis. Budi & Keluarga)" maxLength={80} required />{fields.name && <span className="errtxt">{fields.name}</span>}</label>
          <label className={'field' + (fields.phone ? ' err' : '')}><span className="sr-only">Nomor WhatsApp</span><input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08xx (opsional)" inputMode="tel" maxLength={20} />{fields.phone && <span className="errtxt">{fields.phone}</span>}</label>
          <button className="btn btn-primary" disabled={busy || !name.trim()}>{busy ? <span className="spinner" /> : '+'} Tambah</button>
        </form>
        {publicLink && (
          <div className="row small" style={{ marginTop: 14, color: 'var(--ink-2)' }}>Tautan umum (tanpa nama):
            <code style={{ background: 'var(--cream-2)', padding: '4px 8px', borderRadius: 6 }}>{publicLink.replace(/^https?:\/\//, '')}</code>
            <button className="btn btn-ghost btn-sm" onClick={async () => { await navigator.clipboard.writeText(publicLink).catch(() => {}); toast('Tautan umum disalin', 'ok') }}>Salin</button>
          </div>
        )}
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="row" style={{ padding: '16px 18px', borderBottom: '1px solid var(--line)' }}>
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama…" aria-label="Cari tamu" style={{ maxWidth: 260 }} />
          <div className="tabs-h">
            {([['all', 'Semua'], ['unsent', 'Belum dikirim'], ['sent', 'Terkirim'], ['rsvp', 'Sudah RSVP']] as const).map(([k, l]) => <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>)}
          </div>
        </div>
        {guests === null ? <div style={{ padding: 18 }}><div className="skeleton" style={{ height: 120 }} /></div>
          : guests.length === 0 ? <div className="empty"><b style={{ color: 'var(--ink)' }}>Belum ada tamu</b><p style={{ margin: '6px 0 0' }}>Tambahkan satu per satu atau impor dari CSV. Setiap tamu mendapat tautan dengan namanya di sampul.</p></div>
            : (
              <div style={{ overflowX: 'auto' }}>
                <table className="tbl">
                  <thead><tr><th>Nama</th><th>WhatsApp</th><th>Status</th><th style={{ textAlign: 'right' }}>Aksi</th></tr></thead>
                  <tbody>
                    {shown.map((g) => (
                      <tr key={g.id}>
                        <td style={{ fontWeight: 600 }}>{g.name}</td>
                        <td className="muted">{g.phone ? '+' + g.phone : '—'}</td>
                        <td>
                          <div className="row" style={{ gap: 6 }}>
                            {g.sent_at ? <span className="pill pill-green">Terkirim</span> : <span className="pill pill-gray">Belum</span>}
                            {g.attending === true && <span className="pill pill-gold">Hadir · {g.pax}</span>}
                            {g.attending === false && <span className="pill pill-red">Tidak hadir</span>}
                          </div>
                        </td>
                        <td>
                          <div className="row" style={{ justifyContent: 'flex-end', gap: 6, flexWrap: 'nowrap' }}>
                            <button className="btn btn-sm" style={{ background: '#25D366', color: '#fff' }} onClick={() => wa(g)} title={g.phone ? 'Kirim via WhatsApp' : 'Pilih kontak di WhatsApp'}>
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8a11.5 11.5 0 0 1-4.6-4.1c-.3-.5-1-1.5-1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.6-.1l2 .9c.3.2.5.2.5.4.1.1.1.6-.1 1.2z" /></svg>
                              Kirim
                            </button>
                            <button className="btn btn-ghost btn-sm" onClick={() => copy(g)}>{copied === g.id ? 'Tersalin ✓' : 'Salin link'}</button>
                            <button className="icon-btn" aria-label={`Hapus ${g.name}`} onClick={() => del(g)}>✕</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {shown.length === 0 && <tr><td colSpan={4} className="muted" style={{ textAlign: 'center', padding: 24 }}>Tidak ada tamu yang cocok.</td></tr>}
                  </tbody>
                </table>
              </div>
            )}
      </div>

      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} invId={inv.id} onDone={load} />
      <Modal open={msgOpen} onClose={() => setMsgOpen(false)} title="Template pesan WhatsApp" width={600}>
        <p className="small muted">Variabel: <code>{'{nama}'}</code> <code>{'{mempelai}'}</code> <code>{'{tanggal}'}</code> <code>{'{link}'}</code></p>
        <label className="field"><span className="sr-only">Template</span><textarea rows={12} value={tpl} onChange={(e) => setTpl(e.target.value)} /></label>
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 14 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => setTpl(DEFAULT_MSG)}>Kembalikan default</button>
          <button className="btn btn-primary" onClick={() => { localStorage.setItem('ikatan_wa_tpl', tpl); setMsgOpen(false); toast('Template disimpan di perangkat ini', 'ok') }}>Simpan</button>
        </div>
      </Modal>
    </div>
  )
}

function ImportModal({ open, onClose, invId, onDone }: { open: boolean; onClose: () => void; invId: string; onDone: () => void }) {
  const toast = useToast()
  const [csv, setCsv] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ added: number; errors: string[] } | null>(null)
  const rows = csv.trim() ? csv.trim().split(/\r?\n/).length : 0
  const submit = async () => {
    setBusy(true)
    try {
      const r = await api<{ added: number; errors: string[] | null }>(`/v1/invitations/${invId}/guests/import`, { method: 'POST', body: { csv } })
      setResult({ added: r.added, errors: r.errors || [] })
      onDone()
      if (!r.errors?.length) { toast(`${r.added} tamu ditambahkan`, 'ok'); setCsv(''); onClose() }
    } catch (e) {
      toast(e instanceof ApiError && e.fields ? Object.values(e.fields)[0] : errMsg(e), 'err')
    } finally { setBusy(false) }
  }
  return (
    <Modal open={open} onClose={onClose} title="Impor tamu dari CSV" width={600}>
      <p className="small muted" style={{ lineHeight: 1.6 }}>Satu tamu per baris: <code>nama,nomor_whatsapp</code>. Baris judul (nama,telepon) boleh ada. Bisa salin langsung dari Excel/Google Sheets.</p>
      <label className="upload-drop" style={{ display: 'block', padding: 12, marginBottom: 10 }}>
        <span className="small" style={{ fontWeight: 600 }}>Pilih file .csv</span>
        <input type="file" accept=".csv,text/csv" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) { if (f.size > 512 * 1024) { toast('File maks. 512 KB', 'err'); return } setCsv(await f.text()) } }} />
      </label>
      <label className="field"><span className="sr-only">Isi CSV</span><textarea rows={8} value={csv} onChange={(e) => setCsv(e.target.value.replace(/\t/g, ','))} placeholder={'nama,telepon\nBudi Santoso,081234567890\nSiti & Keluarga,'} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13 }} /></label>
      {result && result.errors.length > 0 && (
        <div className="card" style={{ background: 'var(--warn-soft)', border: 0, padding: 12, marginTop: 10, maxHeight: 140, overflow: 'auto' }}>
          <b className="small">{result.added} ditambahkan, {result.errors.length} baris dilewati:</b>
          <ul className="small" style={{ margin: '6px 0 0', paddingLeft: 18 }}>{result.errors.slice(0, 20).map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
      )}
      <div className="row" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
        <span className="small muted spacer">{rows} baris</span>
        <button className="btn btn-ghost" onClick={onClose}>Tutup</button>
        <button className="btn btn-primary" disabled={!csv.trim() || busy} onClick={submit}>{busy && <span className="spinner" />}Impor</button>
      </div>
    </Modal>
  )
}
