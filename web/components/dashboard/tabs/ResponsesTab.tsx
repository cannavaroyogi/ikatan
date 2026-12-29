'use client'
import { useCallback, useEffect, useState } from 'react'
import type { EditorCtx } from '../Editor'
import type { Wish } from '@/lib/types'
import { api, errMsg } from '@/lib/api'
import { relTime } from '@/lib/format'
import { useToast } from '@/components/ui/Toast'

type R = { id: string; name: string; attending: boolean; pax: number; via_link: boolean; updated_at: string }
type Sum = { attending: number; not_attending: number; pax: number; total: number; guests: number }

export function ResponsesTab({ inv }: EditorCtx) {
  const toast = useToast()
  const [rs, setRs] = useState<R[] | null>(null)
  const [sum, setSum] = useState<Sum | null>(null)
  const [wishes, setWishes] = useState<Wish[] | null>(null)
  const [view, setView] = useState<'rsvp' | 'ucapan'>('rsvp')
  const load = useCallback(async () => {
    const [a, b] = await Promise.all([
      api<{ rsvps: R[]; summary: Sum }>(`/v1/invitations/${inv.id}/rsvps`),
      api<{ wishes: Wish[] }>(`/v1/invitations/${inv.id}/wishes`),
    ])
    setRs(a.rsvps); setSum(a.summary); setWishes(b.wishes)
  }, [inv.id])
  useEffect(() => {
    load().catch((e) => toast(errMsg(e), 'err'))
    const t = setInterval(() => load().catch(() => {}), 20000) // near-real-time refresh
    return () => clearInterval(t)
  }, [load, toast])

  const hide = async (w: Wish, hidden: boolean) => {
    setWishes((x) => x?.map((y) => (y.id === w.id ? { ...y, is_hidden: hidden } : y)) || null)
    await api(`/v1/invitations/${inv.id}/wishes/${w.id}`, { method: 'PATCH', body: { is_hidden: hidden } }).catch((e) => toast(errMsg(e), 'err'))
  }
  const del = async (w: Wish) => {
    if (!confirm('Hapus ucapan ini permanen?')) return
    setWishes((x) => x?.filter((y) => y.id !== w.id) || null)
    await api(`/v1/invitations/${inv.id}/wishes/${w.id}`, { method: 'DELETE' }).catch((e) => toast(errMsg(e), 'err'))
  }
  const pct = sum && sum.total ? Math.round((sum.attending / sum.total) * 100) : 0

  return (
    <div className="stack">
      <div className="stats">
        <div className="stat"><b>{sum?.attending ?? '—'}</b><span>Hadir</span></div>
        <div className="stat"><b>{sum?.pax ?? '—'}</b><span>Total orang (pax)</span></div>
        <div className="stat"><b>{sum?.not_attending ?? '—'}</b><span>Tidak hadir</span></div>
        <div className="stat"><b>{wishes?.length ?? '—'}</b><span>Ucapan</span></div>
      </div>
      {sum && sum.total > 0 && (
        <div className="card" style={{ padding: 18 }}>
          <div className="row small" style={{ justifyContent: 'space-between', marginBottom: 8 }}><b>{sum.total} respons</b><span className="muted">{pct}% hadir{sum.guests ? ` · ${sum.guests} tamu terdaftar` : ''}</span></div>
          <div style={{ display: 'flex', height: 12, borderRadius: 6, overflow: 'hidden', background: '#EEE' }} aria-hidden="true">
            <div style={{ width: pct + '%', background: 'var(--brand)', transition: 'width .6s ease' }} />
            <div style={{ flex: 1, background: '#E3B9AE' }} />
          </div>
        </div>
      )}
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="tabs-h">
          <button className={view === 'rsvp' ? 'on' : ''} onClick={() => setView('rsvp')}>RSVP</button>
          <button className={view === 'ucapan' ? 'on' : ''} onClick={() => setView('ucapan')}>Ucapan</button>
        </div>
        {view === 'rsvp' && <a className="btn btn-ghost btn-sm" href={`/v1/invitations/${inv.id}/rsvps.csv`} download>Ekspor CSV</a>}
      </div>
      {view === 'rsvp' ? (
        rs === null ? <div className="skeleton" style={{ height: 160 }} /> : rs.length === 0 ? <div className="card empty">Belum ada konfirmasi kehadiran. Respons tamu muncul di sini otomatis.</div> : (
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Nama</th><th>Kehadiran</th><th>Jumlah</th><th>Sumber</th><th>Waktu</th></tr></thead>
              <tbody>{rs.map((r) => (
                <tr key={r.id}>
                  <td style={{ fontWeight: 600 }}>{r.name}</td>
                  <td>{r.attending ? <span className="pill pill-green">Hadir</span> : <span className="pill pill-red">Tidak hadir</span>}</td>
                  <td>{r.attending ? r.pax + ' orang' : '—'}</td>
                  <td className="small muted">{r.via_link ? 'Tautan personal' : 'Tautan umum'}</td>
                  <td className="small muted">{relTime(r.updated_at)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )
      ) : wishes === null ? <div className="skeleton" style={{ height: 160 }} /> : wishes.length === 0 ? <div className="card empty">Belum ada ucapan.</div> : (
        <div className="stack" style={{ gap: 10 }}>
          {wishes.map((w) => (
            <div key={w.id} className="card" style={{ padding: 16, opacity: w.is_hidden ? 0.55 : 1, display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <span style={{ width: 38, height: 38, borderRadius: '50%', background: 'var(--brand-soft)', color: 'var(--brand)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, flex: 'none' }}>{w.name.slice(0, 1).toUpperCase()}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="row" style={{ gap: 8 }}><b>{w.name}</b><span className="tiny muted">{relTime(w.created_at)}</span>
                  {w.is_hidden && <span className="pill pill-gray">Disembunyikan</span>}
                  {!!w.reported_count && <span className="pill pill-red">Dilaporkan {w.reported_count}×</span>}
                </div>
                <p style={{ margin: '4px 0 0', lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{w.message}</p>
              </div>
              <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                <button className="btn btn-ghost btn-sm" onClick={() => hide(w, !w.is_hidden)}>{w.is_hidden ? 'Tampilkan' : 'Sembunyikan'}</button>
                <button className="icon-btn" aria-label="Hapus ucapan" onClick={() => del(w)}>✕</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
