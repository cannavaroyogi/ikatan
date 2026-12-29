'use client'
import { useCallback, useEffect, useState } from 'react'
import { api, errMsg } from '@/lib/api'
import { relTime } from '@/lib/format'
import { useToast } from '@/components/ui/Toast'

type Env = { api_key: boolean; key_prefix_ok: boolean; webhook_secret: boolean; available: boolean }
type Access = 'admins' | 'approval' | 'open'
const ACCESS: { key: Access; label: string; desc: string }[] = [
  { key: 'admins', label: 'Hanya admin', desc: 'Pengguna biasa melihat “pembayaran sedang dalam uji coba”.' },
  { key: 'approval', label: 'Semua pengguna, dengan persetujuan admin', desc: 'Setelah bayar uji, order menunggu Anda setujui di Order & refund. Undangan baru aktif setelah disetujui.' },
  { key: 'open', label: 'Semua pengguna, langsung aktif', desc: 'Tidak disarankan: siapa pun bisa mendapat undangan lunas tanpa uang sungguhan.' },
]
type Settings = { mode: 'mock' | 'sandbox' | 'production'; test_access: Access; in_review: number; updated_at: string; updated_by: string | null; webhook_url: string; mock: { available: boolean }; sandbox: Env; production: Env }
type Ev = { id: number; event_id: string; type: string; environment: string; signature_ok: boolean; payment_ref: string; result: string; received_at: string }

const MODES: { key: Settings['mode']; label: string; desc: string }[] = [
  { key: 'mock', label: 'Simulasi', desc: 'Tanpa payment gateway. Tombol “Simulasikan bayar” langsung melunasi. Hanya untuk development.' },
  { key: 'sandbox', label: 'Sandbox doit.id', desc: 'QRIS sungguhan dari doit.id tetapi tanpa uang. Lunasi lewat portal doit.id → Transaksi → “Simulasikan lunas (sandbox)”. Tidak dihitung sebagai pendapatan.' },
  { key: 'production', label: 'Production doit.id', desc: 'Pembeli membayar sungguhan dengan QRIS. Pastikan QRIS live sudah disetujui doit.id.' },
]

function Check({ ok, label }: { ok: boolean; label: string }) {
  return <li className="row small" style={{ gap: 8 }}><span aria-hidden="true" style={{ color: ok ? 'var(--ok)' : 'var(--danger)', fontWeight: 800 }}>{ok ? '✓' : '✕'}</span>{label}{!ok && <span className="sr-only">(belum)</span>}</li>
}

export function PaymentsTab() {
  const toast = useToast()
  const [s, setS] = useState<Settings | null>(null)
  const [evs, setEvs] = useState<Ev[]>([])
  const [busy, setBusy] = useState('')
  const load = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([api<Settings>('/v1/admin/payments/settings'), api<{ events: Ev[] }>('/v1/admin/payments/events')])
      setS(a); setEvs(b.events)
    } catch (e) { toast(errMsg(e), 'err') }
  }, [toast])
  useEffect(() => { load() }, [load])

  const setAccess = async (a: Access) => {
    if (!s || a === s.test_access) return
    if (a === 'open' && !confirm('Buka mode uji untuk semua pengguna tanpa persetujuan? Siapa pun bisa mendapat undangan lunas tanpa uang sungguhan.')) return
    setBusy('access')
    try { setS(await api<Settings>('/v1/admin/payments/settings', { method: 'PUT', body: { test_access: a } })); toast('Akses mode uji diubah', 'ok') }
    catch (e) { toast(errMsg(e), 'err') } finally { setBusy('') }
  }
  const setMode = async (mode: Settings['mode']) => {
    if (!s || mode === s.mode) return
    if (mode === 'production' && !confirm('Aktifkan pembayaran PRODUCTION? Pembeli akan membayar dengan uang sungguhan.')) return
    setBusy(mode)
    try { setS(await api<Settings>('/v1/admin/payments/settings', { method: 'PUT', body: { mode } })); toast('Mode pembayaran diubah', 'ok') }
    catch (e) { toast(errMsg(e), 'err') } finally { setBusy('') }
  }
  const test = async (env: 'sandbox' | 'production') => {
    setBusy('test-' + env)
    try { const r = await api<{ ok: boolean; message: string }>('/v1/admin/payments/test', { method: 'POST', body: { env } }); toast(r.message, r.ok ? 'ok' : 'err') }
    catch (e) { toast(errMsg(e), 'err') } finally { setBusy('') }
  }
  if (!s) return <div className="skeleton" style={{ height: 240 }} />

  const avail = (k: Settings['mode']) => (k === 'mock' ? s.mock.available : s[k].available)
  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="card">
        <div className="card-head"><h2>Mode pembayaran</h2><span className="tiny muted">Diubah {relTime(s.updated_at)}{s.updated_by ? ` oleh ${s.updated_by}` : ''}</span></div>
        <div className="stack" style={{ gap: 10 }} role="radiogroup" aria-label="Mode pembayaran">
          {MODES.map((m) => (
            <button key={m.key} type="button" role="radio" aria-checked={s.mode === m.key} disabled={!avail(m.key) || !!busy} onClick={() => setMode(m.key)}
              className={'pay-method' + (s.mode === m.key ? ' on' : '')} style={{ alignItems: 'flex-start', opacity: avail(m.key) ? 1 : 0.55 }}>
              <span aria-hidden="true" style={{ width: 20, height: 20, marginTop: 2, flex: 'none', borderRadius: '50%', border: `2px solid ${s.mode === m.key ? 'var(--brand)' : 'var(--line-2)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{s.mode === m.key && <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--brand)' }} />}</span>
              <span style={{ flex: 1 }}>
                <b>{m.label}</b>{s.mode === m.key && <span className="pill pill-green" style={{ marginLeft: 8 }}>Aktif</span>}
                <span className="small muted" style={{ display: 'block', marginTop: 4, lineHeight: 1.5 }}>{m.desc}</span>
                {!avail(m.key) && <span className="tiny" style={{ display: 'block', marginTop: 4, color: 'var(--danger)' }}>{m.key === 'mock' ? 'Tidak tersedia di APP_ENV=production.' : 'Belum bisa dipilih: lengkapi kunci di bawah.'}</span>}
              </span>
            </button>
          ))}
        </div>
        <p className="tiny muted" style={{ margin: '12px 0 0' }}>Mode hanya berlaku untuk pembayaran baru. Tagihan yang sudah dibuat tetap memakai environment saat dibuat.</p>
        <fieldset style={{ border: 0, padding: '14px 0 0', margin: '14px 0 0', borderTop: '1px solid var(--line)' }}>
          <legend style={{ padding: 0, fontWeight: 700 }}>Siapa yang boleh memakai mode uji (Simulasi &amp; Sandbox)?</legend>
          <p className="tiny muted" style={{ margin: '4px 0 10px' }}>Pembayaran uji membuat undangan lunas tanpa uang sungguhan. Tidak berpengaruh di mode Production.</p>
          <div className="stack" style={{ gap: 8 }}>
            {ACCESS.map((a) => (
              <label key={a.key} className="row" style={{ gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
                <input type="radio" name="test-access" checked={s.test_access === a.key} disabled={!!busy} onChange={() => setAccess(a.key)} style={{ marginTop: 3 }} />
                <span><b style={{ fontWeight: 600 }}>{a.label}</b><span className="small muted" style={{ display: 'block', marginTop: 2, lineHeight: 1.5 }}>{a.desc}</span></span>
              </label>
            ))}
          </div>
          {s.in_review > 0 && <p className="small" style={{ margin: '10px 0 0', color: 'var(--gold-dark)' }}>{s.in_review} pembayaran uji menunggu persetujuan Anda di <a href="#order">Order &amp; refund</a>.</p>}
        </fieldset>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 18 }}>
        {(['sandbox', 'production'] as const).map((env) => (
          <div key={env} className="card">
            <div className="card-head"><h2>Kunci {env === 'sandbox' ? 'sandbox' : 'production'}</h2>
              <button className="btn btn-ghost btn-sm" disabled={!s[env].api_key || !!busy} onClick={() => test(env)}>{busy === 'test-' + env && <span className="spinner" />}Tes koneksi</button></div>
            <ul className="stack" style={{ gap: 6, listStyle: 'none', padding: 0, margin: 0 }}>
              <Check ok={s[env].api_key} label="API key terpasang" />
              {s[env].api_key && <Check ok={s[env].key_prefix_ok} label={`Format key ${env === 'sandbox' ? 'pb_test_…' : 'pb_live_…'}`} />}
              <Check ok={s[env].webhook_secret} label={`Signing secret webhook${env === 'sandbox' ? ' (disarankan)' : ''}`} />
            </ul>
            <p className="tiny muted" style={{ margin: '12px 0 0', lineHeight: 1.5 }}>Kunci disimpan di secret Kubernetes <code>ikatan-doit</code> (tidak pernah ditampilkan di sini). Setelah diubah, server perlu di-restart.</p>
          </div>
        ))}
        <div className="card">
          <div className="card-head"><h2>Webhook URL</h2></div>
          <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
            <code className="small" style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere', background: 'var(--cream-2)', padding: '8px 10px', borderRadius: 8 }}>{s.webhook_url}</code>
            <button className="btn btn-ghost btn-sm" onClick={() => { navigator.clipboard.writeText(s.webhook_url).catch(() => {}); toast('URL disalin', 'ok') }}>Salin</button>
          </div>
          <p className="tiny muted" style={{ margin: '12px 0 0', lineHeight: 1.5 }}>Isi di portal doit.id → Developer. Satu URL untuk sandbox dan production; signature dicek dengan secret masing-masing.</p>
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="card-head" style={{ padding: '18px 22px 0' }}><h2>Webhook masuk</h2><button className="btn btn-ghost btn-sm" onClick={load}>Muat ulang</button></div>
        {evs.length === 0 ? <div className="empty small">Belum ada webhook dari doit.id.</div> : (
          <div style={{ overflowX: 'auto' }}><table className="tbl">
            <thead><tr><th>Waktu</th><th>Event</th><th>Env</th><th>Signature</th><th>Pembayaran</th><th>Hasil</th></tr></thead>
            <tbody>{evs.map((e) => (
              <tr key={e.id}>
                <td className="small">{new Date(e.received_at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'medium' })}</td>
                <td><code className="small">{e.type || '—'}</code></td>
                <td className="small">{e.environment || '—'}</td>
                <td>{e.signature_ok ? <span className="pill pill-green">valid</span> : <span className="pill pill-red">tidak valid</span>}</td>
                <td className="small muted">{e.payment_ref || '—'}</td>
                <td className="small">{e.result}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </div>
  )
}
