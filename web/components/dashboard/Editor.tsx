'use client'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Shell, Icons } from './Shell'
import { statusPill } from './status'
import { EditTab } from './tabs/EditTab'
import { ThemeTab } from './tabs/ThemeTab'
import { GuestsTab } from './tabs/GuestsTab'
import { ResponsesTab } from './tabs/ResponsesTab'
import { PaymentTab } from './tabs/PaymentTab'
import { SettingsTab } from './tabs/SettingsTab'
import InvitationView from '@/components/invitation/InvitationView'
import { getTheme } from '@/components/invitation/themes'
import { Modal } from '@/components/ui/Modal'
import { Confetti } from '@/components/ui/Confetti'
import { CUSTOM_PRICE, Was, idr } from '@/lib/pricing'
import { designKind, useDesigns, withDesign } from './CustomDesign'
import { useToast } from '@/components/ui/Toast'
import { api, ApiError, errMsg } from '@/lib/api'
import type { Content, Invitation, Media } from '@/lib/types'

export type TabKey = 'edit' | 'tema' | 'tamu' | 'respon' | 'bayar' | 'atur'
type SaveState = 'saved' | 'dirty' | 'saving' | 'error'

export type EditorCtx = {
  inv: Invitation
  setInv: (i: Invitation) => void
  content: Content
  setContent: (fn: (c: Content) => Content) => void
  errors: Record<string, string>
  goto: (t: TabKey) => void
  reload: () => Promise<void>
  /** "Desain Sendiri" templates: the uploaded designs of the template's kind */
  designs: Media[]
  refreshDesigns: () => Promise<Media[]>
}

export default function Editor({ id }: { id: string }) {
  const router = useRouter()
  const sp = useSearchParams()
  const toast = useToast()
  const [inv, setInv] = useState<Invitation | null>(null)
  const [content, setContentState] = useState<Content | null>(null)
  const [tab, setTab] = useState<TabKey>((sp.get('tab') as TabKey) || 'edit')
  const [save, setSave] = useState<SaveState>('saved')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [previewOpen, setPreviewOpen] = useState(false)
  const [showPhone, setShowPhone] = useState(true)
  const [confirm, setConfirm] = useState(false)
  const [upsell, setUpsell] = useState<null | 'template' | 'quota' | 'private'>(null)
  const [published, setPublished] = useState(0)
  const [shareOpen, setShareOpen] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [adminView, setAdminView] = useState<{ owner_email: string } | null>(null)
  const latest = useRef<Content | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inflight = useRef<Promise<boolean> | null>(null)
  const { list: designs, refresh: refreshDesigns } = useDesigns(id, designKind(inv?.template || ''))

  const load = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([
        api<{ invitation: Invitation; admin_view?: { owner_email: string } }>(`/v1/invitations/${id}`),
        api<{ content: Content }>(`/v1/invitations/${id}/draft`),
      ])
      setInv(a.invitation)
      setAdminView(a.admin_view ?? null)
      setContentState((cur) => cur ?? b.content)
      latest.current ??= b.content
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) router.replace('/dashboard')
      else toast(errMsg(e), 'err')
    }
  }, [id, router, toast])
  useEffect(() => { load() }, [load])

  const reloadInv = useCallback(async () => {
    const a = await api<{ invitation: Invitation }>(`/v1/invitations/${id}`)
    setInv(a.invitation)
  }, [id])

  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null }
    if (inflight.current) await inflight.current
    const c = latest.current
    if (!c) return true
    setSave('saving')
    const p = api(`/v1/invitations/${id}/draft`, { method: 'PATCH', body: { content: c } })
      .then(() => {
        if (latest.current === c) setSave('saved')
        setErrors({})
        setInv((i) => (i ? { ...i, has_draft_changes: i.published_version > 0 ? true : i.has_draft_changes } : i))
        return true
      })
      .catch((e) => {
        setSave('error')
        if (e instanceof ApiError && e.fields) setErrors(e.fields)
        else toast('Gagal menyimpan: ' + errMsg(e), 'err')
        return false
      })
      .finally(() => { inflight.current = null })
    inflight.current = p
    return p
  }, [id, toast])

  const setContent = useCallback((fn: (c: Content) => Content) => {
    setContentState((cur) => {
      if (!cur) return cur
      const next = fn(cur)
      latest.current = next
      return next
    })
    setSave('dirty')
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => { flush() }, 900)
  }, [flush])

  // warn on leaving with unsaved changes
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (save === 'dirty' || save === 'saving') { e.preventDefault() } }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [save])

  const goto = useCallback((t: TabKey) => {
    setTab(t)
    const u = new URL(window.location.href)
    u.searchParams.set('tab', t)
    window.history.replaceState(null, '', u)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  if (!inv || !content) {
    return <Shell nav={[]}><div className="stack"><div className="skeleton" style={{ height: 64 }} /><div className="skeleton" style={{ height: 420 }} /></div></Shell>
  }

  const theme = getTheme(inv.template)
  const isBasic = inv.package === 'basic'
  const paid = !!inv.paid_at
  const quotaLeft = inv.revision_limit === null ? Infinity : inv.revision_limit - inv.revisions_used
  const premiumThemeOnBasic = inv.template_tier === 'premium' && isBasic
  const isCustomPkg = inv.package === 'custom'
  const limited = inv.revision_limit !== null
  const preview = designKind(inv.template) ? withDesign(content, designs) : content

  const doPublish = async () => {
    setConfirm(false)
    setPublishing(true)
    const ok = await flush()
    if (!ok) { setPublishing(false); goto('edit'); toast('Perbaiki isian yang ditandai merah dulu', 'err'); return }
    try {
      const r = await api<{ invitation: Invitation; result: { version: number; is_revision: boolean } }>(`/v1/invitations/${id}/publish`, { method: 'POST' })
      setInv(r.invitation)
      setPublished(Date.now())
      setShareOpen(true)
      toast(r.result.is_revision ? 'Perubahan diterbitkan' : 'Undangan terbit!', 'ok')
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.code === 'PAYMENT_REQUIRED') { goto('bayar'); toast(e.message, 'err') }
        else if (e.code === 'TEMPLATE_REQUIRES_PREMIUM') setUpsell('template')
        else if (e.code === 'REVISION_QUOTA_EXCEEDED') setUpsell('quota')
        else if (e.code === 'FEATURE_REQUIRES_PREMIUM') setUpsell('private')
        else if (e.code === 'PACKAGE_CUSTOM_ONLY') { goto('tema'); toast(e.message, 'err') }
        else if (e.code.startsWith('CUSTOM_DESIGN')) { goto('edit'); toast(e.message, 'err') }
        else if (e.fields) { setErrors(e.fields); goto('edit'); toast('Lengkapi data wajib sebelum terbit', 'err') }
        else toast(e.message, 'err')
      } else toast(errMsg(e), 'err')
    } finally { setPublishing(false) }
  }

  const onPublishClick = () => {
    if (!paid) { goto('bayar'); toast('Pilih paket & bayar dulu untuk menerbitkan', 'info'); return }
    if (premiumThemeOnBasic) { setUpsell('template'); return }
    if (isCustomPkg && !designKind(inv.template)) { goto('tema'); toast('Paket Desain Sendiri hanya untuk undangan dari desain Anda sendiri. Pilih "Desain sendiri" di tab Tema.', 'err'); return }
    if (inv.published_version > 0 && limited) {
      if (quotaLeft <= 0) { setUpsell('quota'); return }
      setConfirm(true)
      return
    }
    doPublish()
  }

  const publishLabel = !paid ? 'Bayar & terbitkan' : inv.published_version === 0 ? 'Terbitkan undangan' : 'Terbitkan perubahan'
  const canPublishChanges = !paid || inv.published_version === 0 || inv.has_draft_changes || save !== 'saved'

  const ctx: EditorCtx = { inv, setInv, content, setContent, errors, goto, reload: reloadInv, designs, refreshDesigns }
  const nav = [
    adminView
      ? { key: 'back', label: 'Formulir Shopee', icon: Icons.back, href: '/admin#formulir' }
      : { key: 'back', label: 'Semua undangan', icon: Icons.back, href: '/dashboard' },
    { key: 'edit', label: 'Edit undangan', icon: Icons.edit, onClick: () => goto('edit'), active: tab === 'edit' },
    { key: 'tema', label: 'Tema', icon: Icons.palette, onClick: () => goto('tema'), active: tab === 'tema', count: theme.name },
    { key: 'tamu', label: 'Daftar tamu & kirim', icon: Icons.users, onClick: () => goto('tamu'), active: tab === 'tamu' },
    { key: 'respon', label: 'RSVP & ucapan', icon: Icons.chat, onClick: () => goto('respon'), active: tab === 'respon' },
    { key: 'bayar', label: 'Pembayaran', icon: Icons.card, onClick: () => goto('bayar'), active: tab === 'bayar', count: paid ? (isCustomPkg ? 'Desain Sendiri' : isBasic ? 'Basic' : 'Premium') : 'Belum' },
    { key: 'atur', label: 'Pengaturan', icon: Icons.gear, onClick: () => goto('atur'), active: tab === 'atur' },
  ]
  const publicUrl = (typeof window !== 'undefined' ? window.location.origin : '') + '/i/' + inv.slug

  return (
    <Shell nav={nav}>
      <Confetti fire={published} />
      <div className="stack" style={{ gap: 20 }}>
        {adminView && (
          <div role="note" className="card" style={{ background: 'var(--warn-soft)', borderColor: 'var(--gold)', padding: '12px 16px', fontSize: 14 }}>
            <b>Mode admin.</b> Kamu mengedit undangan milik <b>{adminView.owner_email}</b> (dari formulir Shopee). Perubahan langsung terlihat oleh pemilik dan tercatat di audit log.
          </div>
        )}
        {/* header */}
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
          <div style={{ minWidth: 0 }}>
            <div className="row" style={{ gap: 8 }}>{statusPill(inv)}<SaveBadge s={save} onRetry={flush} /></div>
            <h1 style={{ margin: '6px 0 0', fontFamily: 'var(--serif)', fontSize: 'clamp(28px, 4vw, 38px)', lineHeight: 1.1 }}>{content.bride.nickname || 'Mempelai'} &amp; {content.groom.nickname || 'Mempelai'}</h1>
            {inv.status === 'active' && <a href={`/i/${inv.slug}`} target="_blank" rel="noopener" className="small" style={{ fontWeight: 600 }}>{publicUrl.replace(/^https?:\/\//, '')} ↗</a>}
            <button className="small" onClick={() => goto('atur')} style={{ border: 0, background: 'none', padding: 0, marginLeft: inv.status === 'active' ? 10 : 0, color: 'var(--muted)', textDecoration: 'underline', cursor: 'pointer' }}>Ubah tautan</button>
          </div>
          <div className="row">
            <button className="btn btn-ghost" onClick={() => setPreviewOpen(true)}>Pratinjau</button>
            <button className="btn btn-primary" onClick={onPublishClick} disabled={publishing || inv.status === 'expired' || (!canPublishChanges && paid)} title={!canPublishChanges && paid ? 'Belum ada perubahan untuk diterbitkan' : undefined}>
              {publishing && <span className="spinner" />}{publishLabel}
            </button>
          </div>
        </div>

        <QuotaBox inv={inv} onUpgrade={() => goto('bayar')} premiumThemeOnBasic={premiumThemeOnBasic} custom={!!designKind(inv.template)} />

        {tab === 'edit' || tab === 'tema' ? (
          <div className="editor-grid">
            <div style={{ minWidth: 0 }}>{tab === 'edit' ? <EditTab {...ctx} /> : <ThemeTab {...ctx} />}</div>
            <div className={'preview-col' + (showPhone ? '' : ' collapsed')}>
              <div className="row" style={{ justifyContent: 'space-between', width: '100%', maxWidth: 320 }}>
                <span className="small muted" style={{ fontWeight: 600 }}>Pratinjau langsung</span>
                <button className="btn btn-ghost btn-sm show-phone-toggle" onClick={() => setShowPhone(!showPhone)}>{showPhone ? 'Sembunyikan' : 'Tampilkan'}</button>
              </div>
              <div className="phone">
                <div className="phone-screen">
                  <InvitationView template={inv.template} content={preview} guestName="Nama Tamu" mode="preview" embedded watermark={premiumThemeOnBasic} />
                </div>
              </div>
              {premiumThemeOnBasic && <span className="tiny" style={{ color: 'var(--gold-dark)', textAlign: 'center', maxWidth: 300 }}>Watermark tampil karena tema Premium dipakai di Paket Basic.</span>}
            </div>
          </div>
        ) : tab === 'tamu' ? <GuestsTab {...ctx} />
          : tab === 'respon' ? <ResponsesTab {...ctx} />
            : tab === 'bayar' ? <PaymentTab {...ctx} onPaid={() => { reloadInv(); setPublished(Date.now()) }} />
              : <SettingsTab {...ctx} onPremiumNeeded={() => setUpsell('private')} />}
      </div>

      {/* full preview */}
      {previewOpen && (
        <div className="modal-back" style={{ padding: 0 }} onMouseDown={(e) => { if (e.target === e.currentTarget) setPreviewOpen(false) }}>
          <div style={{ position: 'relative', width: 'min(430px, 100vw)', height: 'min(900px, 100dvh)', background: '#fff', borderRadius: 24, overflow: 'hidden', animation: 'pop .3s ease' }} role="dialog" aria-modal="true" aria-label="Pratinjau undangan">
            <InvitationView template={inv.template} content={preview} guestName="Nama Tamu" mode="preview" embedded watermark={premiumThemeOnBasic} />
            <button className="btn btn-dark btn-sm" style={{ position: 'absolute', top: 12, right: 12, zIndex: 70 }} onClick={() => setPreviewOpen(false)}>Tutup pratinjau</button>
          </div>
        </div>
      )}

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Terbitkan perubahan?">
        <p className="muted" style={{ lineHeight: 1.6 }}>Ini akan memakai <b style={{ color: 'var(--ink)' }}>1 revisi</b>. Sisa setelah ini: <b style={{ color: 'var(--ink)' }}>{quotaLeft - 1} dari {inv.revision_limit}</b>. Edit draf &amp; pratinjau tidak dihitung.</p>
        <div className="qdots" style={{ margin: '6px 0 18px' }}>{Array.from({ length: inv.revision_limit || 0 }, (_, i) => <span key={i} className={i < inv.revisions_used + 1 ? 'used' : ''} style={i === inv.revisions_used ? { animation: 'blink 1s steps(1) infinite' } : undefined} />)}</div>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn btn-ghost" onClick={() => setConfirm(false)}>Batal</button>
          <button className="btn btn-primary" onClick={doPublish}>Ya, terbitkan</button>
        </div>
      </Modal>

      <Modal open={!!upsell} onClose={() => setUpsell(null)} title={upsell === 'quota' ? 'Kuota revisi habis' : upsell === 'private' ? 'Fitur khusus Premium' : 'Tema ini khusus Premium'}>
        <p className="muted" style={{ lineHeight: 1.6 }}>
          {upsell === 'quota' && isCustomPkg ? 'Anda sudah memakai semua revisi Paket Desain Sendiri. Draf tetap bisa diedit, tapi tidak bisa diterbitkan ulang.'
            : upsell === 'quota' ? 'Anda sudah memakai semua revisi Paket Basic. Upgrade ke Premium untuk revisi tanpa batas sampai hari-H.'
            : upsell === 'private' ? 'Undangan privat (hanya tamu terdaftar) tersedia di Paket Premium.'
              : `Tema ${theme.name} punya animasi eksklusif dan hanya bisa diterbitkan dengan Paket Premium. Anda tetap bisa pratinjau, atau ganti ke tema klasik.`}
        </p>
        {!(upsell === 'quota' && isCustomPkg) && <div className="card" style={{ background: 'var(--brand-soft)', border: 0, padding: 16, margin: '8px 0 18px' }}>
          <b>{paid ? 'Upgrade cukup bayar selisih Rp50.000' : <>Premium Package · <Was k="premium" /> Rp75.000</>}</b>
          <div className="small muted">Revisi tanpa batas · 5 tema 3D & pixel · undangan privat</div>
        </div>}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          {upsell === 'template' && <button className="btn btn-ghost" onClick={() => { setUpsell(null); goto('tema') }}>Ganti tema</button>}
          {upsell === 'quota' && isCustomPkg
            ? <button className="btn btn-primary" onClick={() => setUpsell(null)}>Mengerti</button>
            : <button className="btn btn-gold" onClick={() => { setUpsell(null); goto('bayar') }}>{paid ? 'Upgrade +Rp50.000' : 'Pilih Premium'}</button>}
        </div>
      </Modal>

      <ShareModal open={shareOpen} onClose={() => setShareOpen(false)} url={publicUrl} onGuests={() => { setShareOpen(false); goto('tamu') }} />
    </Shell>
  )
}

function SaveBadge({ s, onRetry }: { s: SaveState; onRetry: () => void }) {
  if (s === 'saving') return <span className="save-ind"><span className="spinner" />Menyimpan…</span>
  if (s === 'dirty') return <span className="save-ind">● Perubahan belum disimpan</span>
  if (s === 'error') return <span className="save-ind" style={{ color: 'var(--danger)' }}>Gagal menyimpan · <button onClick={onRetry} style={{ border: 0, background: 'none', color: 'inherit', textDecoration: 'underline', cursor: 'pointer', padding: 0 }}>coba lagi</button></span>
  return <span className="save-ind"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--ok)" strokeWidth="2.5" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>Draf tersimpan</span>
}

function QuotaBox({ inv, onUpgrade, premiumThemeOnBasic, custom }: { inv: Invitation; onUpgrade: () => void; premiumThemeOnBasic: boolean; custom: boolean }) {
  if (!inv.paid_at && custom) {
    return (
      <div className="quota unpaid">
        <div style={{ flex: 1, minWidth: 220 }}><b>Mode draf · gratis</b><div className="small muted">Unggah desain Anda &amp; lihat pratinjaunya. Bayar Paket Desain Sendiri Rp{idr(CUSTOM_PRICE)} saat siap menerbitkan.</div></div>
        <button className="btn btn-primary btn-sm" onClick={onUpgrade}>Lihat paket</button>
      </div>
    )
  }
  if (!inv.paid_at) {
    return (
      <div className="quota unpaid">
        <div style={{ flex: 1, minWidth: 220 }}><b>Mode draf · gratis</b><div className="small muted">Edit &amp; pratinjau sepuasnya. Bayar saat siap menerbitkan (promo mulai <Was k="basic" /> Rp25.000).</div></div>
        <button className="btn btn-primary btn-sm" onClick={onUpgrade}>Lihat paket</button>
      </div>
    )
  }
  if (inv.package === 'premium') {
    return (
      <div className="quota premium">
        <span style={{ fontSize: 20 }} aria-hidden="true">∞</span>
        <div style={{ flex: 1 }}><b>Premium Package · revisi tanpa batas</b><div className="small muted">Bebas ubah sampai hari-H.</div></div>
      </div>
    )
  }
  const limit = inv.revision_limit ?? 3
  const left = Math.max(0, limit - inv.revisions_used)
  const pkg = inv.package === 'custom' ? 'Paket Desain Sendiri' : 'Basic Package'
  const wrongTpl = inv.package === 'custom' && !custom
  return (
    <div className={'quota ' + (left === 0 ? 'blocked' : 'basic')}>
      <div style={{ flex: 1, minWidth: 220 }}>
        <b>{left === 0 ? 'Kuota revisi habis' : `${pkg} · sisa ${left} dari ${limit} revisi`}</b>
        <div className="small muted">{wrongTpl ? 'Paket ini khusus untuk desain Anda sendiri: pilih "Desain sendiri" di tab Tema untuk terbit. ' : ''}{left === 0 ? 'Draf tetap bisa diedit, tapi tidak bisa diterbitkan ulang.' : inv.published_version === 0 ? 'Terbit pertama tidak dihitung sebagai revisi.' : 'Setiap "Terbitkan perubahan" memakai 1 revisi.'}{premiumThemeOnBasic ? ' Tema Premium perlu upgrade untuk terbit.' : ''}</div>
      </div>
      <div className="qdots" aria-label={`${inv.revisions_used} dari ${limit} revisi terpakai`}>{Array.from({ length: limit }, (_, i) => <span key={i} className={i < inv.revisions_used ? 'used' : ''} />)}</div>
      {inv.package === 'basic' && <button className={'btn btn-sm ' + (left === 0 ? 'btn-primary' : 'btn-gold')} onClick={onUpgrade}>Upgrade +Rp50.000</button>}
    </div>
  )
}

function ShareModal({ open, onClose, url, onGuests }: { open: boolean; onClose: () => void; url: string; onGuests: () => void }) {
  const [copied, setCopied] = useState(false)
  const toast = useToast()
  return (
    <Modal open={open} onClose={onClose} title="Undangan sudah live!">
      <p className="muted" style={{ lineHeight: 1.6 }}>Bagikan tautan umum, atau kirim tautan personal berisi nama tiap tamu dari menu Daftar tamu.</p>
      <div className="row" style={{ background: 'var(--cream-2)', borderRadius: 12, padding: 8, flexWrap: 'nowrap' }}>
        <code style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 14, padding: '0 6px' }}>{url}</code>
        <button className="btn btn-dark btn-sm" onClick={async () => { await navigator.clipboard.writeText(url).catch(() => {}); setCopied(true); toast('Tautan disalin', 'ok'); setTimeout(() => setCopied(false), 1500) }}>{copied ? 'Tersalin ✓' : 'Salin'}</button>
      </div>
      <div className="row" style={{ justifyContent: 'flex-end', marginTop: 18 }}>
        <a className="btn btn-ghost" href={url} target="_blank" rel="noopener">Buka undangan ↗</a>
        <button className="btn btn-primary" onClick={onGuests}>Kirim ke tamu</button>
      </div>
    </Modal>
  )
}

