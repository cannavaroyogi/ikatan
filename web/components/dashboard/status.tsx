import type { Invitation } from '@/lib/types'

export function statusPill(inv: Invitation) {
  if (inv.status === 'expired') return <span className="pill pill-gray">Berakhir</span>
  if (inv.status === 'active') return <span className="pill pill-green"><span className="dot" />Aktif</span>
  if (inv.paid_at) return <span className="pill pill-gold">Sudah bayar · belum terbit</span>
  return <span className="pill pill-gray">Draf</span>
}

