'use client'
import { COLLECTIONS } from '@/components/invitation/themes'
import { useCallback, useEffect, useState } from 'react'
import { Shell, Icons } from '@/components/dashboard/Shell'
import { api, errMsg } from '@/lib/api'
import { rupiah, relTime } from '@/lib/format'
import { useToast } from '@/components/ui/Toast'
import { FormsTab } from '@/components/admin/FormsTab'
import { OverviewTab } from '@/components/admin/OverviewTab'
import { PaymentsTab } from '@/components/admin/PaymentsTab'
import { SitesTab } from '@/components/admin/SitesTab'

type Tpl = { id: number; slug: string; name: string; tier: 'classic' | 'premium' | 'custom'; collection: string; is_active: boolean; usage: number }
type AOrder = { id: string; invitation_slug: string; owner_email: string; type: string; package: string; amount_idr: number; status: string; gateway: string; created_at: string }
type Log = { id: number; actor_email: string | null; action: string; target: string; ip: string; created_at: string }
type RW = { id: string; invitation_slug: string; name: string; message: string; reported_count: number; is_hidden: boolean; created_at: string }
type Tab = 'ringkas' | 'formulir' | 'tema' | 'desain' | 'order' | 'bayar' | 'moderasi' | 'audit'

function AdminInner({ tab, onGo }: { tab: Tab; onGo: (t: Tab) => void }) {
  const toast = useToast()
  const [tpls, setTpls] = useState<Tpl[]>([])
  const [orders, setOrders] = useState<AOrder[]>([])
  const [logs, setLogs] = useState<Log[]>([])
  const [rw, setRw] = useState<RW[]>([])
  const load = useCallback(async () => {
    try {
      if (tab === 'tema') setTpls((await api<{ templates: Tpl[] }>('/v1/admin/templates')).templates)
      if (tab === 'order') setOrders((await api<{ orders: AOrder[] }>('/v1/admin/orders')).orders)
      if (tab === 'audit') setLogs((await api<{ logs: Log[] }>('/v1/admin/audit-logs')).logs)
      if (tab === 'moderasi') setRw((await api<{ wishes: RW[] }>('/v1/admin/reported-wishes')).wishes)
    } catch (e) { toast(errMsg(e), 'err') }
  }, [tab, toast])
  useEffect(() => { load() }, [load])

  const patchTpl = async (t: Tpl, body: Partial<Pick<Tpl, 'tier' | 'is_active' | 'collection'>>) => {
    setTpls((x) => x.map((y) => (y.id === t.id ? { ...y, ...body } : y)))
    await api(`/v1/admin/templates/${t.id}`, { method: 'PATCH', body }).then(() => toast('Tema diperbarui', 'ok')).catch((e) => { toast(errMsg(e), 'err'); load() })
  }
  const review = async (o: AOrder, approve: boolean) => {
    const msg = approve
      ? `Setujui pembayaran uji ${rupiah(o.amount_idr)} untuk ${o.invitation_slug}? Undangan langsung aktif tanpa uang sungguhan.`
      : `Tolak pembayaran uji ${rupiah(o.amount_idr)} untuk ${o.invitation_slug}? Undangan tidak diaktifkan.`
    if (!confirm(msg)) return
    await api(`/v1/admin/payments/orders/${o.id}/${approve ? 'approve' : 'reject'}`, { method: 'POST' })
      .then(() => { toast(approve ? 'Disetujui, undangan aktif' : 'Pembayaran uji ditolak', 'ok'); load() })
      .catch((e) => toast(errMsg(e), 'err'))
  }
  const refund = async (o: AOrder) => {
    if (!confirm(`Refund ${rupiah(o.amount_idr)} untuk ${o.invitation_slug}? Paket undangan akan dikembalikan.${o.gateway.startsWith('doit') ? '\n\nDana QRIS doit.id belum dikembalikan otomatis: lakukan refund di portal doit.id juga.' : ''}`)) return
    await api(`/v1/admin/orders/${o.id}/refund`, { method: 'POST' }).then(() => { toast('Refund tercatat', 'ok'); load() }).catch((e) => toast(errMsg(e), 'err'))
  }
  const moderate = async (w: RW, hidden: boolean) => {
    await api(`/v1/admin/wishes/${w.id}`, { method: 'PATCH', body: { is_hidden: hidden } }).then(() => load()).catch((e) => toast(errMsg(e), 'err'))
  }

  return (
    <div className="stack" style={{ maxWidth: 1100 }}>
      <h1 style={{ margin: 0, fontFamily: 'var(--serif)', fontSize: 40 }}>Admin</h1>
      {tab === 'formulir' && <FormsTab />}
      {tab === 'bayar' && <PaymentsTab />}
      {tab === 'desain' && <SitesTab />}
      {tab === 'ringkas' && <OverviewTab onGo={onGo} />}
      {tab === 'tema' && (<>
        <p className="small muted" style={{ margin: 0 }}>Koleksi menentukan kelompok tema di katalog (beranda, editor, formulir Shopee). Tier menentukan paket yang bisa memakainya. Tema nonaktif disembunyikan dari katalog; undangan yang sudah memakainya tetap jalan. Perubahan langsung berlaku.</p>
        <div className="table-wrap"><table className="tbl">
          <thead><tr><th>#</th><th>Tema</th><th>Koleksi</th><th>Tier</th><th>Aktif</th><th>Dipakai</th></tr></thead>
          <tbody>{tpls.map((t) => (
            <tr key={t.id}>
              <td>{String(t.id).padStart(2, '0')}</td><td style={{ fontWeight: 600 }}>{t.name}<div className="tiny muted">{t.slug}</div></td><td>{t.tier === 'custom' ? <span className="small muted">Desain sendiri</span> : <select className="input" aria-label={`Koleksi ${t.name}`} style={{ minHeight: 36, padding: '4px 8px', width: 190 }} value={t.collection} onChange={(e) => patchTpl(t, { collection: e.target.value })}>{COLLECTIONS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select>}</td>
              <td>{t.tier === 'custom' ? <span className="small muted">Paket Desain Sendiri</span> : <select className="input" aria-label={`Tier ${t.name}`} style={{ minHeight: 36, padding: '4px 8px', width: 130 }} value={t.tier} onChange={(e) => patchTpl(t, { tier: e.target.value as Tpl['tier'] })}><option value="classic">Klasik</option><option value="premium">Premium</option></select>}</td>
              <td><label className="switch"><input type="checkbox" checked={t.is_active} onChange={(e) => patchTpl(t, { is_active: e.target.checked })} /><span className="track" /><span className="sr-only">Aktif</span></label></td>
              <td>{t.usage}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </>)}
      {tab === 'order' && (
        <div className="table-wrap"><table className="tbl">
          <thead><tr><th>Waktu</th><th>Undangan</th><th>Pemilik</th><th>Jenis</th><th>Jumlah</th><th>Status</th><th /></tr></thead>
          <tbody>{orders.map((o) => (
            <tr key={o.id}>
              <td className="small">{relTime(o.created_at)}</td><td>{o.invitation_slug}</td><td className="small">{o.owner_email}</td>
              <td>{o.type === 'upgrade' ? 'Upgrade' : o.package}</td><td style={{ fontWeight: 700 }}>{rupiah(o.amount_idr)}</td>
              <td><span className={'pill ' + (o.status === 'paid' ? 'pill-green' : o.status === 'pending' || o.status === 'review' ? 'pill-gold' : 'pill-gray')}>{o.status === 'review' ? 'perlu persetujuan' : o.status}</span></td>
              <td>{o.status === 'paid' && <button className="btn btn-danger btn-sm" onClick={() => refund(o)}>Refund</button>}
                {o.status === 'review' && <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                  <button className="btn btn-primary btn-sm" onClick={() => review(o, true)}>Setujui</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => review(o, false)}>Tolak</button>
                </span>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {tab === 'moderasi' && (rw.length === 0 ? <div className="card empty">Tidak ada ucapan yang dilaporkan.</div> : (
        <div className="stack" style={{ gap: 10 }}>{rw.map((w) => (
          <div key={w.id} className="card row" style={{ padding: 16, alignItems: 'flex-start', opacity: w.is_hidden ? 0.6 : 1 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="row" style={{ gap: 8 }}><b>{w.name}</b><span className="tiny muted">di /i/{w.invitation_slug} · {relTime(w.created_at)}</span><span className="pill pill-red">{w.reported_count}× dilaporkan</span></div>
              <p style={{ margin: '4px 0 0', overflowWrap: 'anywhere' }}>{w.message}</p>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => moderate(w, !w.is_hidden)}>{w.is_hidden ? 'Tampilkan' : 'Sembunyikan'}</button>
          </div>
        ))}</div>
      ))}
      {tab === 'audit' && (
        <div className="table-wrap"><table className="tbl">
          <thead><tr><th>Waktu</th><th>Aktor</th><th>Aksi</th><th>Target</th><th>IP</th></tr></thead>
          <tbody>{logs.map((l) => (
            <tr key={l.id}><td className="small">{new Date(l.created_at).toLocaleString('id-ID')}</td><td className="small">{l.actor_email || 'sistem'}</td><td><code>{l.action}</code></td><td className="small">{l.target}</td><td className="small muted">{l.ip}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </div>
  )
}

export default function AdminPage() {
  const [tab, setTab] = useState<Tab>('ringkas')
  useEffect(() => { // #formulir etc. so "back" from the editor returns to the same tab
    const read = () => {
      const h = window.location.hash.slice(1) as Tab
      if (['ringkas', 'formulir', 'tema', 'desain', 'order', 'bayar', 'moderasi', 'audit'].includes(h)) setTab(h)
    }
    read()
    window.addEventListener('hashchange', read) // in-page links such as <a href="#order">
    return () => window.removeEventListener('hashchange', read)
  }, [])
  const go = (k: Tab) => { setTab(k); history.replaceState(null, '', '#' + k) }
  const it = (k: Tab, label: string, icon: React.ReactNode) => ({ key: k, label, icon, onClick: () => go(k), active: tab === k })
  return (
    <Shell nav={[
      { key: 'home', label: 'Dashboard', icon: Icons.back, href: '/dashboard' },
      it('ringkas', 'Ringkasan', Icons.home), it('formulir', 'Formulir Shopee', Icons.edit), it('tema', 'Tema & tier', Icons.palette), it('desain', 'Review desain HTML', Icons.shield), it('order', 'Order & refund', Icons.card), it('bayar', 'Pembayaran', Icons.gear),
      it('moderasi', 'Moderasi ucapan', Icons.chat), it('audit', 'Audit log', Icons.shield),
    ]}>
      <AdminInner tab={tab} onGo={go} />
    </Shell>
  )
}
