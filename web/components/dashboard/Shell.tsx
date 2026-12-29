'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Logo } from '@/components/ui/Logo'
import { api } from '@/lib/api'
import type { Me } from '@/lib/types'

const MeCtx = createContext<Me | null>(null)
export const useMe = () => useContext(MeCtx)

export type NavItem = { key: string; label: string; icon: ReactNode; count?: number | string; href?: string; onClick?: () => void; active?: boolean }

export const Icons = {
  edit: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>,
  palette: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="13.5" cy="6.5" r="1.5" /><circle cx="17.5" cy="10.5" r="1.5" /><circle cx="8.5" cy="7.5" r="1.5" /><circle cx="6.5" cy="12.5" r="1.5" /><path d="M12 2a10 10 0 0 0 0 20c1 0 1.5-.8 1.5-1.5 0-.4-.1-.7-.4-1-.3-.3-.4-.6-.4-1 0-.8.7-1.5 1.5-1.5H16a6 6 0 0 0 6-6c0-5-4.5-9-10-9z" /></svg>,
  users: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.6c2 .6 3.3 2.4 3.8 5.4" /></svg>,
  chat: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>,
  card: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></svg>,
  gear: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>,
  home: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 10.5L12 3l9 7.5V21H3z" /><path d="M9 21v-7h6v7" /></svg>,
  user: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></svg>,
  shield: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>,
  logout: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>,
  back: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>,
}

export function Shell({ nav, children, footer }: { nav: NavItem[]; children: ReactNode; footer?: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null)
  const [open, setOpen] = useState(false)
  const router = useRouter()
  const path = usePathname()
  useEffect(() => {
    api<Me>('/v1/auth/me').then((m) => {
      if (!m.user) router.replace('/masuk?next=' + encodeURIComponent(path))
      else setMe(m)
    }).catch(() => router.replace('/masuk'))
  }, [router, path])
  const logout = async () => {
    await api('/v1/auth/logout', { method: 'POST' }).catch(() => {})
    router.replace('/')
  }
  if (!me?.user) {
    return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><span className="spinner" style={{ width: 28, height: 28, color: 'var(--brand)' }} aria-label="Memuat" /></div>
  }
  const item = (n: NavItem) => {
    const inner = <>{n.icon}<span>{n.label}</span>{n.count !== undefined && <span className="count">{n.count}</span>}</>
    const cls = 'nav-item' + (n.active ? ' active' : '')
    return n.href
      ? <Link key={n.key} href={n.href} className={cls} aria-current={n.active ? 'page' : undefined} onClick={() => setOpen(false)}>{inner}</Link>
      : <button key={n.key} className={cls} aria-current={n.active ? 'page' : undefined} onClick={() => { n.onClick?.(); setOpen(false) }}>{inner}</button>
  }
  return (
    <MeCtx.Provider value={me}>
      <div className="dash">
        <div className="topbar">
          <Logo href="/dashboard" size={24} />
          <button className="icon-btn" aria-label="Buka menu" aria-expanded={open} onClick={() => setOpen(true)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7h16M4 12h16M4 17h16" /></svg></button>
        </div>
        <aside className={'dash-side' + (open ? ' open' : '')} aria-label="Menu dashboard">
          <div className="row" style={{ justifyContent: 'space-between', padding: '0 8px 18px' }}>
            <Logo href="/dashboard" size={26} />
            {open && <button className="icon-btn" aria-label="Tutup menu" onClick={() => setOpen(false)}>✕</button>}
          </div>
          {nav.map(item)}
          <div style={{ flex: 1 }} />
          {footer}
          <div style={{ borderTop: '1px solid var(--line)', marginTop: 12, paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {me.user.is_admin && item({ key: 'admin', label: 'Admin', icon: Icons.shield, href: '/admin', active: path.startsWith('/admin') })}
            {item({ key: 'akun', label: 'Akun & privasi', icon: Icons.user, href: '/dashboard/akun', active: path === '/dashboard/akun' })}
            <button className="nav-item" onClick={logout}>{Icons.logout}<span>Keluar</span></button>
            <span className="tiny muted" style={{ padding: '6px 12px', overflow: 'hidden', textOverflow: 'ellipsis' }} title={me.user.email}>{me.user.email}</span>
            {me.env !== 'production' && <span className="pill pill-gold" style={{ margin: '4px 12px', alignSelf: 'flex-start' }}>{me.env}{me.mock_payment ? ' · mock payment' : ''}</span>}
          </div>
        </aside>
        <main className="dash-main">{children}</main>
      </div>
    </MeCtx.Provider>
  )
}
