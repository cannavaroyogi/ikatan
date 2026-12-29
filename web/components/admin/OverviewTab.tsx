'use client'
import { useCallback, useEffect, useState } from 'react'
import { api, errMsg } from '@/lib/api'
import { rupiah, relTime, shortDate } from '@/lib/format'
import { COLLECTIONS } from '@/components/invitation/themes'

type BD = { key: string; orders: number; revenue: number }
type Overview = {
  users: number; invitations: number; active: number; paid_orders: number; revenue_idr: number
  revenue: {
    today: number; this_month: number; last_month: number; last_30: number; prev_30: number; orders_30: number; avg_order: number
    pending: number; pending_idr: number; refunded: number; refunded_idr: number; conversion: number; paid_invitations: number
  }
  daily: { day: string; revenue: number; orders: number }[]
  channels: BD[]; packages: BD[]; types: BD[]
  people: { total: number; new_7: number; new_30: number }
  invites: { draft: number; active: number; expired: number; new_7: number; private: number }
  forms: { open: number; locked: number; submitted: number; cancelled: number; submitted_7: number }
  engagement: { guests: number; guests_sent: number; rsvps: number; attending: number; pax: number; wishes: number; photos: number; music: number; storage_bytes: number }
  attention: { reported_wishes: number; stale_forms: number; locked_forms: number; paid_unpublished: number; stale_pending: number; in_review?: number; sites_review?: number; media_stuck: number; media_rejected_7: number; expiring_7: number }
  top_templates: { slug: string; name: string; tier: string; collection: string; total: number; paid: number }[]
  upcoming: { id: string; slug: string; date: string; status: string; couple: string; template: string; rsvps: number }[]
  recent_orders: { invitation_slug: string; package: string; type: string; amount_idr: number; status: string; gateway: string; created_at: string }[]
}
export type AdminTabKey = 'ringkas' | 'formulir' | 'tema' | 'desain' | 'order' | 'bayar' | 'moderasi' | 'audit'

const LABEL: Record<string, string> = { shopee: 'Shopee', website: 'Website', basic: 'Basic', premium: 'Premium', custom: 'Desain Sendiri', new: 'Pembelian baru', upgrade: 'Upgrade paket' }
const num = (n: number) => n.toLocaleString('id-ID')
const pct = (n: number) => `${Math.round(n * 100)}%`
const compact = (n: number) => (n >= 1e6 ? `${(n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt` : n >= 1e3 ? `${Math.round(n / 1e3)} rb` : String(n))
const bytes = (b: number) => (b >= 1 << 30 ? `${(b / (1 << 30)).toFixed(1)} GB` : b >= 1 << 20 ? `${(b / (1 << 20)).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`)
const dayLabel = (d: string) => { const [, m, day] = d.split('-').map(Number); return `${day}/${m}` }

/** "▲ 12% dari bulan lalu" in text ink; null when there's no baseline. */
function Delta({ now, prev, label }: { now: number; prev: number; label: string }) {
  if (!prev) return <span className="tiny muted">{now ? `Belum ada data ${label}` : '—'}</span>
  const d = (now - prev) / prev
  return <span className="tiny muted"><span style={{ color: 'var(--ink)', fontWeight: 700 }}>{d >= 0 ? '▲' : '▼'} {Math.abs(Math.round(d * 100))}%</span> dari {label}</span>
}

function Kpi({ label, value, sub }: { label: string; value: string; sub: React.ReactNode }) {
  return (
    <div className="stat">
      <span>{label}</span>
      <b style={{ fontSize: value.length > 8 ? 'clamp(18px, 4.8vw, 24px)' : 28, overflowWrap: 'anywhere' }}>{value}</b>
      {sub}
    </div>
  )
}

/** Single-series daily revenue bars with a hover tooltip and a table fallback. */
function RevenueChart({ daily }: { daily: Overview['daily'] }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 640, H = 200, padL = 56, padB = 22, padT = 8
  const max = Math.max(...daily.map((d) => d.revenue), 1)
  const nice = (() => { const p = 10 ** Math.floor(Math.log10(max)); const s = [1, 2, 2.5, 5, 10].find((k) => k * p >= max) || 10; return s * p })()
  const step = (W - padL) / daily.length, bw = Math.max(4, step - 4)
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / nice)
  const h = hover === null ? null : daily[hover]
  const total = daily.reduce((s, d) => s + d.revenue, 0)
  return (
    <div>
      {total === 0 && <p className="small muted" style={{ margin: '0 0 8px' }}>Belum ada penjualan dalam 30 hari terakhir.</p>}
      <div style={{ position: 'relative' }} onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Pendapatan harian 30 hari terakhir, total ${rupiah(total)}`} style={{ display: 'block' }}>
          {[0, 0.5, 1].map((f) => (
            <g key={f}>
              <line x1={padL} x2={W} y1={y(nice * f)} y2={y(nice * f)} stroke="var(--line)" strokeWidth={1} />
              <text x={padL - 8} y={y(nice * f) + 4} textAnchor="end" fontSize={11} fill="var(--ink-3)">{compact(nice * f)}</text>
            </g>
          ))}
          {daily.map((d, i) => {
            const x = padL + i * step + (step - bw) / 2, top = y(d.revenue), hh = H - padB - top
            return (
              <g key={d.day} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0} aria-label={`${dayLabel(d.day)}: ${rupiah(d.revenue)}, ${d.orders} order`}>
                <rect x={padL + i * step} y={padT} width={step} height={H - padT - padB} fill="transparent" />
                {d.revenue > 0 && <path d={`M${x},${H - padB} V${top + Math.min(4, hh)} q0,-4 4,-4 h${bw - 8} q4,0 4,4 V${H - padB} Z`} fill="var(--brand)" opacity={hover === null || hover === i ? 1 : 0.45} />}
                {((i % 7 === 0 && i < daily.length - 4) || i === daily.length - 1) && <text x={i === daily.length - 1 ? W : padL + i * step + step / 2} y={H - 6} textAnchor={i === daily.length - 1 ? 'end' : 'middle'} fontSize={11} fill="var(--ink-3)">{dayLabel(d.day)}</text>}
              </g>
            )
          })}
          <line x1={padL} x2={W} y1={H - padB} y2={H - padB} stroke="var(--line-2)" strokeWidth={1} />
        </svg>
        {h && hover !== null && (
          <div role="status" style={{ position: 'absolute', top: 0, left: `clamp(0px, calc(${((padL + hover * step + step / 2) / W) * 100}% - 70px), calc(100% - 150px))`, width: 150, pointerEvents: 'none', background: 'var(--ink)', color: '#fff', borderRadius: 10, padding: '8px 10px', fontSize: 12, boxShadow: '0 6px 20px rgba(0,0,0,.18)' }}>
            <div style={{ opacity: .75 }}>{shortDate(h.day)}</div>
            <b style={{ fontSize: 14 }}>{rupiah(h.revenue)}</b>
            <div style={{ opacity: .75 }}>{h.orders} order lunas</div>
          </div>
        )}
      </div>
      <details className="tiny muted" style={{ marginTop: 8 }}>
        <summary style={{ cursor: 'pointer' }}>Lihat sebagai tabel</summary>
        <table className="tbl" style={{ marginTop: 8 }}><thead><tr><th>Tanggal</th><th>Order</th><th>Pendapatan</th></tr></thead>
          <tbody>{daily.filter((d) => d.orders > 0).map((d) => <tr key={d.day}><td>{shortDate(d.day)}</td><td>{d.orders}</td><td>{rupiah(d.revenue)}</td></tr>)}</tbody></table>
      </details>
    </div>
  )
}

/** Label · value rows with a thin share meter (one hue: magnitude only). */
function Shares({ rows, money = true }: { rows: { key: string; label: string; value: number; sub?: string }[]; money?: boolean }) {
  const total = rows.reduce((s, r) => s + r.value, 0)
  if (!rows.length || !total) return <p className="small muted" style={{ margin: 0 }}>Belum ada data.</p>
  return (
    <div className="stack" style={{ gap: 12 }}>
      {rows.map((r) => (
        <div key={r.key}>
          <div className="row small" style={{ justifyContent: 'space-between', gap: 8, flexWrap: 'nowrap' }}>
            <span style={{ fontWeight: 600 }}>{r.label}{r.sub && <span className="muted" style={{ fontWeight: 400 }}> · {r.sub}</span>}</span>
            <span style={{ whiteSpace: 'nowrap' }}><b>{money ? rupiah(r.value) : num(r.value)}</b> <span className="muted">({pct(r.value / total)})</span></span>
          </div>
          <div style={{ height: 6, borderRadius: 4, background: 'var(--cream-2)', marginTop: 6, overflow: 'hidden' }}>
            <div style={{ width: `${(r.value / total) * 100}%`, height: '100%', borderRadius: 4, background: 'var(--brand)' }} />
          </div>
        </div>
      ))}
    </div>
  )
}

function Mini({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--cream)', border: '1px solid var(--line)' }}>
      <div className="tiny muted">{label}</div>
      <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-.01em' }}>{value}</div>
      {hint && <div className="tiny muted">{hint}</div>}
    </div>
  )
}

export function OverviewTab({ onGo }: { onGo: (t: AdminTabKey) => void }) {
  const [o, setO] = useState<Overview | null>(null)
  const [err, setErr] = useState('')
  const [at, setAt] = useState<Date | null>(null)
  const load = useCallback(async () => {
    try { setO(await api<Overview>('/v1/admin/stats')); setAt(new Date()); setErr('') } catch (e) { setErr(errMsg(e)) }
  }, [])
  useEffect(() => { load() }, [load])

  if (err && !o) return <div className="card empty">{err} <button className="btn btn-ghost btn-sm" onClick={load}>Coba lagi</button></div>
  if (!o) return <div className="stats">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton" style={{ height: 110 }} />)}</div>

  const r = o.revenue, a = o.attention
  const todo = [
    { n: a.reported_wishes, text: 'ucapan dilaporkan tamu dan masih tampil', tab: 'moderasi' as const, sev: 'red' },
    { n: a.locked_forms, text: 'formulir Shopee terkunci (kode salah 10×)', tab: 'formulir' as const, sev: 'red' },
    { n: a.stale_forms, text: 'formulir Shopee belum diisi pembeli lebih dari 3 hari', tab: 'formulir' as const, sev: 'gold' },
    { n: a.paid_unpublished, text: 'undangan sudah dibayar tapi belum pernah diterbitkan', tab: 'order' as const, sev: 'gold' },
    { n: a.in_review ?? 0, text: 'pembayaran uji menunggu persetujuan Anda', tab: 'order' as const, sev: 'gold' },
    { n: a.sites_review ?? 0, text: 'desain HTML pelanggan menunggu pemeriksaan', tab: 'desain' as const, sev: 'gold' },
    { n: a.stale_pending, text: 'pembayaran tertunda lebih dari 1 jam', tab: 'order' as const, sev: 'gray' },
    { n: a.media_stuck, text: 'unggahan media tertahan di antrean (>15 menit) — cek worker', tab: null, sev: 'red' },
    { n: a.media_rejected_7, text: 'unggahan media ditolak dalam 7 hari', tab: null, sev: 'gray' },
    { n: a.expiring_7, text: 'undangan aktif kedaluwarsa dalam 7 hari', tab: null, sev: 'gray' },
  ].filter((t) => t.n > 0)
  const collection = (k: string) => COLLECTIONS.find((c) => c.key === k)?.label || k

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="small muted">Angka dihitung langsung dari database · zona waktu WIB{at && ` · diperbarui ${at.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`}</span>
        <button className="btn btn-ghost btn-sm" onClick={load}>Muat ulang</button>
      </div>

      <div className="stats">
        <Kpi label="Pendapatan bulan ini" value={rupiah(r.this_month)} sub={<Delta now={r.this_month} prev={r.last_month} label="bulan lalu" />} />
        <Kpi label="Pendapatan 30 hari" value={rupiah(r.last_30)} sub={<span className="tiny muted">{r.orders_30} order · hari ini {rupiah(r.today)}</span>} />
        <Kpi label="Total pendapatan" value={rupiah(o.revenue_idr)} sub={<span className="tiny muted">{num(o.paid_orders)} order · rata-rata {rupiah(r.avg_order)}</span>} />
        <Kpi label="Undangan berbayar" value={num(r.paid_invitations)} sub={<span className="tiny muted">konversi {pct(r.conversion)} dari {num(o.invitations)} undangan</span>} />
        <Kpi label="Pengguna" value={num(o.people.total)} sub={<span className="tiny muted">+{o.people.new_7} minggu ini · +{o.people.new_30} 30 hari</span>} />
      </div>

      <div className="card" style={{ padding: 20 }}>
        <div className="card-head" style={{ marginBottom: todo.length ? 12 : 0 }}>
          <h2>Perlu ditindaklanjuti</h2>
          {!todo.length && <span className="pill pill-green">✓ Semua beres</span>}
        </div>
        {todo.length > 0 && (
          <div className="stack" style={{ gap: 8 }}>
            {todo.map((t) => (
              <div key={t.text} className="row small" style={{ justifyContent: 'space-between', padding: '8px 12px', borderRadius: 10, background: 'var(--cream)' }}>
                <span><span className={`pill pill-${t.sev}`} style={{ marginRight: 8 }}>{t.n}</span>{t.text}</span>
                {t.tab && <button className="btn btn-ghost btn-sm" onClick={() => onGo(t.tab!)}>Buka →</button>}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="ov-split">
        <div className="card" style={{ minWidth: 0 }}>
          <div className="card-head" style={{ marginBottom: 8 }}>
            <h2>Pendapatan harian · 30 hari</h2>
            <Delta now={r.last_30} prev={r.prev_30} label="30 hari sebelumnya" />
          </div>
          <RevenueChart daily={o.daily} />
        </div>
        <div className="card">
          <div className="card-head"><h2>Sumber penjualan</h2><span className="tiny muted">semua waktu</span></div>
          <Shares rows={o.channels.map((c) => ({ key: c.key, label: LABEL[c.key] || c.key, value: c.revenue, sub: `${c.orders} order` }))} />
          <h3 className="small muted" style={{ margin: '20px 0 10px', fontWeight: 600 }}>Per paket</h3>
          <Shares rows={o.packages.map((c) => ({ key: c.key, label: LABEL[c.key] || c.key, value: c.revenue, sub: `${c.orders} order` }))} />
          <h3 className="small muted" style={{ margin: '20px 0 10px', fontWeight: 600 }}>Jenis order</h3>
          <Shares rows={o.types.map((c) => ({ key: c.key, label: LABEL[c.key] || c.key, value: c.revenue, sub: `${c.orders} order` }))} />
          {(r.pending > 0 || r.refunded > 0) && (
            <p className="tiny muted" style={{ margin: '16px 0 0' }}>
              {r.pending > 0 && <>Tertunda: {r.pending} order ({rupiah(r.pending_idr)}). </>}
              {r.refunded > 0 && <>Refund: {r.refunded} order ({rupiah(r.refunded_idr)}).</>}
            </p>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 18 }}>
        <div className="card">
          <div className="card-head"><h2>Undangan</h2><span className="tiny muted">+{o.invites.new_7} dibuat minggu ini</span></div>
          <Shares money={false} rows={[
            { key: 'active', label: 'Aktif (terbit)', value: o.invites.active },
            { key: 'draft', label: 'Draf', value: o.invites.draft },
            { key: 'expired', label: 'Kedaluwarsa', value: o.invites.expired },
          ]} />
          <p className="tiny muted" style={{ margin: '14px 0 0' }}>{o.invites.private} undangan disetel privat.</p>
        </div>
        <div className="card">
          <div className="card-head"><h2>Formulir Shopee</h2><button className="btn btn-ghost btn-sm" onClick={() => onGo('formulir')}>Kelola →</button></div>
          <div className="grid-2" style={{ gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
            <Mini label="Menunggu diisi" value={num(o.forms.open)} />
            <Mini label="Sudah diisi" value={num(o.forms.submitted)} hint={`${o.forms.submitted_7} minggu ini`} />
            <Mini label="Terkunci" value={num(o.forms.locked)} />
            <Mini label="Dibatalkan" value={num(o.forms.cancelled)} />
          </div>
        </div>
        <div className="card">
          <div className="card-head"><h2>Keterlibatan tamu</h2></div>
          <div className="grid-2" style={{ gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
            <Mini label="Tamu terdaftar" value={num(o.engagement.guests)} hint={`${num(o.engagement.guests_sent)} sudah dikirimi link`} />
            <Mini label="RSVP masuk" value={num(o.engagement.rsvps)} hint={`${num(o.engagement.attending)} hadir · ${num(o.engagement.pax)} orang`} />
            <Mini label="Ucapan" value={num(o.engagement.wishes)} />
            <Mini label="Media" value={`${num(o.engagement.photos)} foto`} hint={`${num(o.engagement.music)} lagu · ${bytes(o.engagement.storage_bytes)}`} />
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 18 }}>
        <div className="card" style={{ minWidth: 0 }}>
          <div className="card-head"><h2>Acara 30 hari ke depan</h2><span className="tiny muted">undangan berbayar</span></div>
          {o.upcoming.length === 0 ? <p className="small muted" style={{ margin: 0 }}>Belum ada acara dalam 30 hari ke depan.</p> : (
            <div className="stack" style={{ gap: 10 }}>
              {o.upcoming.map((u) => (
                <div key={u.id} className="row small" style={{ justifyContent: 'space-between', gap: 8, flexWrap: 'nowrap' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{u.couple}</div>
                    <div className="tiny muted">{shortDate(u.date)} · {u.template} · {u.rsvps} RSVP</div>
                  </div>
                  <span className={'pill ' + (u.status === 'active' ? 'pill-green' : 'pill-gold')}>{u.status === 'active' ? 'Terbit' : 'Draf'}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="card" style={{ minWidth: 0 }}>
          <div className="card-head"><h2>Tema terpopuler</h2><button className="btn btn-ghost btn-sm" onClick={() => onGo('tema')}>Semua tema →</button></div>
          {o.top_templates.length === 0 ? <p className="small muted" style={{ margin: 0 }}>Belum ada undangan.</p> : (
            <Shares money={false} rows={o.top_templates.map((t) => ({ key: t.slug, label: t.name, value: t.total, sub: `${collection(t.collection)} · ${t.paid} berbayar` }))} />
          )}
        </div>
        <div className="card" style={{ minWidth: 0 }}>
          <div className="card-head"><h2>Order terbaru</h2><button className="btn btn-ghost btn-sm" onClick={() => onGo('order')}>Semua order →</button></div>
          {o.recent_orders.length === 0 ? <p className="small muted" style={{ margin: 0 }}>Belum ada order.</p> : (
            <div className="stack" style={{ gap: 10 }}>
              {o.recent_orders.map((x, i) => (
                <div key={i} className="row small" style={{ justifyContent: 'space-between', gap: 8, flexWrap: 'nowrap' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.invitation_slug}</div>
                    <div className="tiny muted">{relTime(x.created_at)} · {x.gateway === 'shopee' ? 'Shopee' : x.gateway === 'doit_sandbox' ? 'Sandbox (uji)' : x.gateway === 'doit' ? 'QRIS' : 'Website'} · {x.type === 'upgrade' ? 'Upgrade' : LABEL[x.package] || x.package}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <b>{rupiah(x.amount_idr)}</b>
                    <div><span className={'pill ' + (x.status === 'paid' ? 'pill-green' : x.status === 'pending' ? 'pill-gold' : 'pill-gray')}>{x.status === 'paid' ? 'Lunas' : x.status === 'pending' ? 'Tertunda' : x.status === 'refunded' ? 'Refund' : 'Batal'}</span></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
