'use client'
import { useCatalog } from '@/lib/catalog'
import { useCallback, useEffect, useState } from 'react'
import type { EditorCtx } from '../Editor'
import { useMe } from '../Shell'
import type { Order } from '@/lib/types'
import { api, errMsg } from '@/lib/api'
import { rupiah } from '@/lib/format'
import { useToast } from '@/components/ui/Toast'
import { Modal } from '@/components/ui/Modal'
import { CUSTOM_PRICE, PRICES, Was, idr, pct, pkgName } from '@/lib/pricing'

const METHODS: Record<string, { label: string; color: string; short: string; kind: 'va' | 'qris' | 'ewallet' }> = {
  va_bca: { label: 'BCA Virtual Account', color: '#0060AF', short: 'BCA', kind: 'va' },
  va_mandiri: { label: 'Mandiri Virtual Account', color: '#003D79', short: 'MDR', kind: 'va' },
  qris: { label: 'QRIS (semua e-wallet & m-banking)', color: '#E2231A', short: 'QRIS', kind: 'qris' },
  gopay: { label: 'GoPay', color: '#00AED6', short: 'GoPay', kind: 'ewallet' },
  ovo: { label: 'OVO', color: '#4C3494', short: 'OVO', kind: 'ewallet' },
}

const check = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--brand)" strokeWidth="2.4" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
const lock = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9A9A9A" strokeWidth="2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>

export function PaymentTab({ inv, onPaid }: EditorCtx & { onPaid: () => void }) {
  const THEMES = useCatalog()
  const toast = useToast()
  const me = useMe()
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [pkg, setPkg] = useState<'basic' | 'premium'>('premium')
  const custom = inv.template_tier === 'custom'
  const [order, setOrder] = useState<Order | null>(null)
  const [busy, setBusy] = useState(false)
  const load = useCallback(async () => {
    const r = await api<{ orders: Order[] }>(`/v1/invitations/${inv.id}/orders`)
    setOrders(r.orders)
  }, [inv.id])
  useEffect(() => { load().catch(() => setOrders([])) }, [load])

  const create = async (type: 'new' | 'upgrade') => {
    setBusy(true)
    try {
      const r = await api<{ order: Order }>(`/v1/invitations/${inv.id}/orders`, { method: 'POST', body: type === 'new' ? { type, package: custom ? 'custom' : pkg } : { type, package: 'premium' } })
      setOrder(r.order)
      load()
    } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
  }

  const paidDone = () => { setOrder(null); load(); onPaid(); toast('Pembayaran berhasil! Anda bisa menerbitkan undangan sekarang.', 'ok') }
  const reviewDone = () => { setOrder(null); load(); toast('Pembayaran diterima. Undangan aktif setelah disetujui admin.', 'info') }
  const paid = !!inv.paid_at
  const testing = me?.payment_mode === 'testing'
  const inReview = (orders || []).some((o) => o.status === 'review')
  // waiting for an admin: check every 15 s and pick up the approval without a reload
  useEffect(() => {
    if (!inReview) return
    const waiting = new Set((orders || []).filter((o) => o.status === 'review').map((o) => o.id))
    const t = setInterval(async () => {
      try {
        const r = await api<{ orders: Order[] }>(`/v1/invitations/${inv.id}/orders`)
        const decided = r.orders.filter((o) => waiting.has(o.id) && o.status !== 'review')
        if (!decided.length) return
        setOrders(r.orders)
        if (decided.some((o) => o.status === 'paid')) { onPaid(); toast('Pembayaran disetujui admin. Undangan Anda sudah aktif!', 'ok') }
        else toast('Pembayaran uji ditolak admin. Silakan hubungi admin atau coba lagi.', 'err')
      } catch { /* keep waiting */ }
    }, 15000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inReview, inv.id, onPaid, toast])
  return (
    <div className="stack" style={{ maxWidth: 900 }}>
      {inReview && (
        <div className="card" role="status" style={{ borderColor: 'var(--gold)', background: 'var(--gold-soft, #fbf6e9)' }}>
          <b>Pembayaran diterima, menunggu persetujuan admin</b>
          <p className="small muted" style={{ margin: '4px 0 0', lineHeight: 1.55 }}>Pembayaran uji coba Anda sudah masuk. Undangan akan aktif setelah admin menyetujuinya. Halaman ini akan diperbarui otomatis setelah disetujui.</p>
        </div>
      )}
      {!inReview && me?.payment_approval && (
        <div className="card small" role="note" style={{ lineHeight: 1.55 }}>
          <b>Mode uji coba.</b> Pembayaran saat ini masih uji coba (bukan uang sungguhan). Setelah dibayar, admin akan memeriksa dan menyetujui sebelum undangan aktif.
        </div>
      )}
      {testing && (
        <div className="card" role="status" style={{ borderColor: 'var(--gold)', background: 'var(--gold-soft, #fbf6e9)' }}>
          <b>Pembayaran online sedang dalam uji coba</b>
          <p className="small muted" style={{ margin: '4px 0 0', lineHeight: 1.55 }}>Untuk sementara pembayaran belum dibuka untuk umum. Silakan coba lagi nanti, atau hubungi admin jika membeli lewat Shopee.</p>
        </div>
      )}
      {!paid && custom ? (
        <div className="card">
          <div className="card-head"><div><h2>Paket Desain Sendiri</h2><p className="small muted" style={{ margin: '4px 0 0' }}>Untuk undangan dari video atau HTML buatan Anda. Sekali bayar per undangan.</p></div></div>
          <div className="pkg on" style={{ cursor: 'default', maxWidth: 460 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}><b style={{ fontSize: 17 }}>Desain Sendiri</b><Radio on /></div>
            <div style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-.02em' }}>Rp{idr(CUSTOM_PRICE)}</div>
            <ul className="small" style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <li className="row" style={{ gap: 8 }}>{check}{inv.template === 'desain-html' ? 'Halaman HTML Anda online di ikatan.live (dicek tim kami)' : 'Video Anda online dengan tombol putar & jeda, dikompres otomatis'}</li>
              <li className="row" style={{ gap: 8 }}>{check}Nama tamu personal di tautan</li>
              <li className="row" style={{ gap: 8 }}>{check}RSVP, buku ucapan &amp; amplop digital</li>
              <li className="row" style={{ gap: 8 }}>{check}Maksimal 3x revisi setelah terbit</li>
              <li className="row" style={{ gap: 8 }}>{check}Aktif sampai 3 bulan setelah acara</li>
            </ul>
          </div>
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 18 }}>
            <span className="muted small spacer">Total: <b style={{ color: 'var(--ink)', fontSize: 18 }}>{rupiah(CUSTOM_PRICE)}</b></span>
            <button className="btn btn-primary" onClick={() => create('new')} disabled={busy || testing || inReview}>{busy && <span className="spinner" />}Lanjut bayar</button>
          </div>
        </div>
      ) : !paid ? (
        <div className="card">
          <div className="card-head"><div><h2>Pilih paket</h2><p className="small muted" style={{ margin: '4px 0 0' }}>Sekali bayar per undangan. Harga ditentukan server, tidak ada biaya tersembunyi.</p></div></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
            <button className={'pkg' + (pkg === 'basic' ? ' on' : '')} onClick={() => setPkg('basic')} aria-pressed={pkg === 'basic'}>
              <div className="row" style={{ justifyContent: 'space-between' }}><b style={{ fontSize: 17 }}>Basic</b><Radio on={pkg === 'basic'} /></div>
              <div className="row" style={{ gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}><Was k="basic" style={{ fontSize: 15 }} /><span style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-.02em' }}>Rp{idr(PRICES.basic.now)}</span><span className="pill" style={{ background: '#C8463B', color: '#fff' }}>Promo −{pct('basic')}%</span></div>
              <ul className="small" style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <li className="row" style={{ gap: 8 }}>{check}{THEMES.filter((t) => t.tier === 'classic').length} tema klasik &amp; foto</li>
                <li className="row" style={{ gap: 8 }}>{check}Maksimal 3x revisi setelah terbit</li>
                <li className="row" style={{ gap: 8 }}>{check}RSVP, ucapan, peta, amplop</li>
                <li className="row muted" style={{ gap: 8 }}>{lock}Tema 3D &amp; pixel</li>
              </ul>
              {inv.template_tier === 'premium' && <span className="small" style={{ color: 'var(--gold-dark)' }}>Tema {inv.template} Anda saat ini Premium — perlu ganti ke tema klasik untuk terbit dengan Basic.</span>}
            </button>
            <button className={'pkg' + (pkg === 'premium' ? ' on' : '')} onClick={() => setPkg('premium')} aria-pressed={pkg === 'premium'} style={{ position: 'relative' }}>
              <span className="pill" style={{ position: 'absolute', top: -12, right: 18, background: 'var(--gold)', color: 'var(--ink)' }}>Paling diminati</span>
              <div className="row" style={{ justifyContent: 'space-between' }}><b style={{ fontSize: 17 }}>Premium</b><Radio on={pkg === 'premium'} /></div>
              <div className="row" style={{ gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}><Was k="premium" style={{ fontSize: 15 }} /><span style={{ fontSize: 32, fontWeight: 800, letterSpacing: '-.02em' }}>Rp{idr(PRICES.premium.now)}</span><span className="pill" style={{ background: '#C8463B', color: '#fff' }}>Promo −{pct('premium')}%</span></div>
              <ul className="small" style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <li className="row" style={{ gap: 8 }}>{check}Semua {THEMES.length} tema termasuk ilustrasi, 3D &amp; pixel</li>
                <li className="row" style={{ gap: 8 }}>{check}Revisi tanpa batas</li>
                <li className="row" style={{ gap: 8 }}>{check}Undangan privat</li>
                <li className="row" style={{ gap: 8 }}>{check}Semua fitur Basic</li>
              </ul>
            </button>
          </div>
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 18 }}>
            <span className="muted small spacer">Total: <b style={{ color: 'var(--ink)', fontSize: 18 }}>{rupiah(PRICES[pkg].now)}</b></span>
            <button className="btn btn-primary" onClick={() => create('new')} disabled={busy || testing || inReview}>{busy && <span className="spinner" />}Lanjut bayar</button>
          </div>
        </div>
      ) : inv.package === 'basic' ? (
        <div className="card" style={{ background: 'linear-gradient(135deg, #FBF3E6, #fff)', borderColor: '#EAD9B8' }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div style={{ maxWidth: 520 }}>
              <span className="pill pill-gold">Basic aktif</span>
              <h2 style={{ marginTop: 10, fontFamily: 'var(--serif)', fontSize: 30 }}>Upgrade ke Premium</h2>
              <p className="muted" style={{ lineHeight: 1.6 }}>Revisi tanpa batas, 5 tema 3D &amp; pixel, dan undangan privat. Cukup bayar selisihnya.</p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="small muted" style={{ textDecoration: 'line-through' }}>Rp75.000</div>
              <div style={{ fontSize: 34, fontWeight: 800 }}>Rp50.000</div>
              <button className="btn btn-gold" style={{ marginTop: 8 }} onClick={() => create('upgrade')} disabled={busy || testing || inReview}>{busy && <span className="spinner" />}Upgrade sekarang</button>
            </div>
          </div>
        </div>
      ) : inv.package === 'custom' ? (
        <div className="quota premium"><span aria-hidden="true" style={{ fontSize: 22 }}>✓</span><div><b>Paket Desain Sendiri aktif</b><div className="small muted">Desain Anda siap diterbitkan, dengan maksimal {inv.revision_limit ?? 3}x revisi setelah terbit. Terima kasih!</div></div></div>
      ) : (
        <div className="quota premium"><span aria-hidden="true" style={{ fontSize: 22 }}>✓</span><div><b>Premium Package aktif</b><div className="small muted">Semua fitur terbuka. Terima kasih!</div></div></div>
      )}

      <div className="card" style={{ padding: 0 }}>
        <div style={{ padding: '18px 22px', borderBottom: '1px solid var(--line)' }}><h2>Riwayat pembayaran</h2></div>
        {orders === null ? <div style={{ padding: 18 }}><div className="skeleton" style={{ height: 60 }} /></div> : orders.length === 0 ? <div className="empty small">Belum ada transaksi.</div> : (
          <div style={{ overflowX: 'auto' }}>
            <table className="tbl">
              <thead><tr><th>Tanggal</th><th>Jenis</th><th>Jumlah</th><th>Status</th><th /></tr></thead>
              <tbody>{orders.map((o) => (
                <tr key={o.id}>
                  <td className="small">{new Date(o.created_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                  <td>{o.type === 'upgrade' ? 'Upgrade → Premium' : pkgName(o.package)}</td>
                  <td style={{ fontWeight: 700 }}>{rupiah(o.amount_idr)}</td>
                  <td>{o.status === 'paid' ? <span className="pill pill-green">Lunas</span> : o.status === 'pending' ? <span className="pill pill-gold">Menunggu</span> : o.status === 'review' ? <span className="pill pill-gold">Menunggu persetujuan</span> : o.status === 'refunded' ? <span className="pill pill-gray">Refund</span> : o.status === 'rejected' ? <span className="pill pill-gray">Ditolak</span> : <span className="pill pill-gray">Dibatalkan</span>}</td>
                  <td style={{ textAlign: 'right' }}>{o.status === 'pending' && <button className="btn btn-ghost btn-sm" onClick={() => setOrder(o)}>Bayar</button>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>

      {order?.gateway.startsWith('doit') ? (
        <QrisSheet order={order} invId={inv.id} onClose={() => { setOrder(null); load() }} onPaid={paidDone} onReview={reviewDone} />
      ) : (
        <PaySheet order={order} mock={!!me?.mock_payment} onClose={() => setOrder(null)} onPaid={paidDone} onReview={reviewDone} />
      )}
    </div>
  )
}

type QrisState = { status: string; qr_png?: string; hosted_url?: string; expires_at?: string; environment?: string; retry_in?: number; reason?: string }

/** doit.id QRIS: QR from our API (re-issued when the ~10-minute dynamic QR lapses), status by polling. */
function QrisSheet({ order, invId, onClose, onPaid, onReview }: { order: Order; invId: string; onClose: () => void; onPaid: () => void; onReview: () => void }) {
  const toast = useToast()
  const [q, setQ] = useState<QrisState | null>(null)
  const [err, setErr] = useState('')
  const [checking, setChecking] = useState(false)
  const [done, setDone] = useState<false | 'paid' | 'review'>(false)
  const [now, setNow] = useState(Date.now())
  const finish = useCallback(() => { setDone('paid'); setTimeout(onPaid, 1400) }, [onPaid])
  const toReview = useCallback(() => { setDone('review'); setTimeout(onReview, 2600) }, [onReview])
  const fetchQR = useCallback(async (manual = false) => {
    if (manual) setChecking(true)
    try {
      const r = await api<QrisState>(`/v1/invitations/${invId}/orders/${order.id}/qris`)
      setQ(r); setErr('')
      if (r.status === 'paid') finish()
      else if (r.status === 'review') toReview()
      else if (manual) toast('Belum ada pembayaran masuk', 'info')
    } catch (e) { setErr(errMsg(e)) } finally { setChecking(false) }
  }, [invId, order.id, finish, toReview, toast])
  useEffect(() => { fetchQR() }, [fetchQR])
  // cheap status poll against our own API (webhook marks the order paid); QR refreshed every 8 minutes
  useEffect(() => {
    if (done) return
    const poll = setInterval(async () => {
      try {
        const r = await api<{ orders: Order[] }>(`/v1/invitations/${invId}/orders`)
        const o = r.orders.find((x) => x.id === order.id)
        if (o?.status === 'paid') finish()
        else if (o?.status === 'review') toReview()
        else if (o && o.status !== 'pending') setQ({ status: o.status })
      } catch { /* keep polling */ }
    }, 4000)
    const refresh = setInterval(() => fetchQR(), 8 * 60 * 1000)
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => { clearInterval(poll); clearInterval(refresh); clearInterval(tick) }
  }, [done, invId, order.id, finish, toReview, fetchQR])
  useEffect(() => { if (q?.retry_in) { const t = setTimeout(() => fetchQR(), q.retry_in * 1000); return () => clearTimeout(t) } }, [q, fetchQR])

  const sandbox = (q?.environment || order.instructions?.environment) === 'sandbox'
  const hosted = q?.hosted_url || order.instructions?.hosted_url
  const left = q?.expires_at ? Math.max(0, new Date(q.expires_at).getTime() - now) : null
  const mmss = left === null ? '' : `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`
  return (
    <Modal open onClose={onClose} title={done === 'review' ? 'Menunggu persetujuan admin' : done ? 'Pembayaran berhasil' : 'Bayar dengan QRIS'}>
      {done === 'review' ? (
        <div style={{ textAlign: 'center', padding: '20px 0' }} className="pop">
          <p style={{ fontWeight: 700, fontSize: 18, margin: 0 }}>{rupiah(order.amount_idr)} diterima</p>
          <p className="small muted" style={{ lineHeight: 1.55 }}>Ini pembayaran uji coba. Undangan Anda aktif setelah admin menyetujuinya.</p>
        </div>
      ) : done ? (
        <div style={{ textAlign: 'center', padding: '20px 0' }} className="pop">
          <svg width="72" height="72" viewBox="0 0 24 24" fill="none" stroke="var(--ok)" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path className="draw" d="M7 12.5l3.2 3.2L17 9" /></svg>
          <p style={{ fontWeight: 700, fontSize: 18 }}>{rupiah(order.amount_idr)} diterima</p>
        </div>
      ) : (
        <div className="stack" style={{ marginTop: 10, gap: 14 }}>
          <div className="row" style={{ justifyContent: 'space-between', background: 'var(--cream-2)', padding: '12px 14px', borderRadius: 12 }}>
            <span className="small">{order.type === 'upgrade' ? 'Upgrade Basic → Premium' : `Paket ${pkgName(order.package)}`}</span>
            <b style={{ fontSize: 20 }}>{rupiah(order.amount_idr)}</b>
          </div>
          {sandbox && <div className="pill pill-gold" style={{ whiteSpace: 'normal', padding: '8px 12px', lineHeight: 1.4 }}>{order.needs_approval
            ? 'Mode uji coba: QR ini tidak bisa dibayar dengan uang sungguhan. Admin akan mengonfirmasi pembayaran uji Anda, lalu undangan aktif setelah disetujui.'
            : 'Mode sandbox doit.id: QR ini untuk uji coba, tidak ada uang sungguhan. Lunasi lewat portal doit.id → Transaksi → “Simulasikan lunas (sandbox)”.'}</div>}
          {q && q.status !== 'pending' && q.status !== 'paid' ? (
            <div className="card empty small">Tagihan ini sudah {q.reason === 'failed' ? 'gagal' : 'kedaluwarsa'}. Tutup lalu buat pembayaran baru.</div>
          ) : (
            <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
              {q?.qr_png ? <img src={q.qr_png} alt={`Kode QRIS pembayaran ${rupiah(order.amount_idr)}`} width={240} height={240} style={{ imageRendering: 'pixelated' }} />
                : err ? <div className="small" style={{ color: 'var(--danger)', textAlign: 'center' }}>{err}</div>
                : <div className="skeleton" style={{ width: 240, height: 240 }} />}
              <span className="small muted" style={{ textAlign: 'center' }}>Pindai dengan aplikasi m-banking atau e-wallet apa pun (GoPay, OVO, DANA, ShopeePay, dll.){mmss && <><br />Tagihan berlaku {mmss}</>}</span>
            </div>
          )}
          <div className="row" style={{ gap: 8 }}>
            <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => fetchQR(true)} disabled={checking}>{checking && <span className="spinner" />}Saya sudah bayar, cek status</button>
            {hosted && <a className="btn btn-ghost" href={hosted} target="_blank" rel="noopener noreferrer">Buka halaman bayar</a>}
          </div>
          <p className="tiny muted" style={{ margin: 0 }}>Status diperbarui otomatis setelah pembayaran diterima. Jangan bayar dua kali.</p>
        </div>
      )}
    </Modal>
  )
}

function Radio({ on }: { on: boolean }) {
  return <span aria-hidden="true" style={{ width: 22, height: 22, borderRadius: '50%', border: `2px solid ${on ? 'var(--brand)' : 'var(--line-2)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{on && <span style={{ width: 12, height: 12, borderRadius: '50%', background: 'var(--brand)', animation: 'pop .2s ease' }} />}</span>
}

function PaySheet({ order, mock, onClose, onPaid, onReview }: { order: Order | null; mock: boolean; onClose: () => void; onPaid: () => void; onReview: () => void }) {
  const toast = useToast()
  const [method, setMethod] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  useEffect(() => { setMethod(null); setDone(false) }, [order?.id])
  if (!order) return null
  const methods = (order.instructions?.methods as string[] | undefined) || Object.keys(METHODS)
  const m = method ? METHODS[method] : null
  // display-only reference number for the simulated method (no real account)
  const ref = order.id.replace(/\D/g, '').padEnd(16, '0').slice(0, 16)
  const simulate = async () => {
    setBusy(true)
    try {
      const r = await api<{ order: Order }>(`/v1/dev/orders/${order.id}/mark-paid`, { method: 'POST' })
      if (r.order?.status === 'review') { onReview(); return }
      setDone(true)
      setTimeout(onPaid, 1300)
    } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(false) }
  }
  return (
    <Modal open onClose={onClose} title={done ? 'Pembayaran berhasil' : 'Pembayaran'}>
      {done ? (
        <div style={{ textAlign: 'center', padding: '20px 0' }} className="pop">
          <svg width="72" height="72" viewBox="0 0 24 24" fill="none" stroke="var(--ok)" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path className="draw" d="M7 12.5l3.2 3.2L17 9" /></svg>
          <p style={{ fontWeight: 700, fontSize: 18 }}>{rupiah(order.amount_idr)} diterima</p>
        </div>
      ) : (
        <div className="stack" style={{ marginTop: 10, gap: 14 }}>
          <div className="row" style={{ justifyContent: 'space-between', background: 'var(--cream-2)', padding: '12px 14px', borderRadius: 12 }}>
            <span className="small">{order.type === 'upgrade' ? 'Upgrade Basic → Premium' : `Paket ${pkgName(order.package)}`}</span>
            <b style={{ fontSize: 20 }}>{rupiah(order.amount_idr)}</b>
          </div>
          {mock && <div className="pill pill-gold" style={{ whiteSpace: 'normal', padding: '8px 12px', lineHeight: 1.4 }}>{order.instructions?.message || 'Mode development: pembayaran disimulasikan.'}</div>}
          {!m ? (
            <div className="stack" style={{ gap: 8 }}>
              <b className="small">Pilih metode pembayaran</b>
              {methods.filter((k) => METHODS[k]).map((k) => (
                <button key={k} className="pay-method" onClick={() => setMethod(k)}>
                  <span className="pay-logo" style={{ background: METHODS[k].color }}>{METHODS[k].short}</span>
                  <span style={{ flex: 1, fontWeight: 600 }}>{METHODS[k].label}</span><span aria-hidden="true">›</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="stack" style={{ gap: 12, animation: 'rise .25s ease' }}>
              <button className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setMethod(null)}>← Ganti metode</button>
              <div className="row"><span className="pay-logo" style={{ background: m.color }}>{m.short}</span><b>{m.label}</b></div>
              {m.kind === 'va' && (
                <div className="card" style={{ padding: 16, textAlign: 'center' }}>
                  <div className="small muted">Nomor Virtual Account {mock ? '(simulasi)' : ''}</div>
                  <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: '.08em', margin: '6px 0' }}>{ref.replace(/(\d{4})/g, '$1 ').trim()}</div>
                  <button className="btn btn-ghost btn-sm" onClick={() => { navigator.clipboard.writeText(ref).catch(() => {}); toast('Nomor VA disalin', 'ok') }}>Salin nomor</button>
                </div>
              )}
              {m.kind === 'qris' && (
                <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                  <FakeQR seed={ref} />
                  <span className="small muted">{mock ? 'QR simulasi — tidak bisa dipindai' : 'Pindai dengan aplikasi apa pun'}</span>
                </div>
              )}
              {m.kind === 'ewallet' && <div className="card small" style={{ padding: 16 }}>Anda akan diarahkan ke aplikasi {m.label} untuk menyetujui pembayaran.</div>}
              {mock ? (
                <button className="btn btn-primary btn-block" onClick={simulate} disabled={busy}>{busy && <span className="spinner" />}Simulasikan bayar</button>
              ) : <p className="small muted">Menunggu pembayaran… status diperbarui otomatis.</p>}
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}

function FakeQR({ seed }: { seed: string }) {
  const n = 25
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const cells: boolean[] = []
  for (let i = 0; i < n * n; i++) { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; cells.push((h >>> 0) % 2 === 0) }
  const finder = (x: number, y: number) => {
    for (const [fx, fy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
      const dx = x - fx, dy = y - fy
      if (dx >= 0 && dx < 7 && dy >= 0 && dy < 7) return dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4) ? 1 : 0
    }
    return -1
  }
  return (
    <svg width="180" height="180" viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" role="img" aria-label="Kode QR simulasi">
      <rect width={n} height={n} fill="#fff" />
      {cells.map((on, i) => { const x = i % n, y = Math.floor(i / n); const f = finder(x, y); return (f === 1 || (f === -1 && on)) ? <rect key={i} x={x} y={y} width="1" height="1" fill="#1F2A24" /> : null })}
    </svg>
  )
}
