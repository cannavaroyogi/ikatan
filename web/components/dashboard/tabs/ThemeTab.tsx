'use client'
import { useState } from 'react'
import type { EditorCtx } from '../Editor'
import { MiniCover } from '@/components/invitation/MiniCover'
import { brideHijab } from '@/components/invitation/art'
import { COLLECTIONS, CUSTOM_THEMES, getTheme, isPhotoFamily, type Collection } from '@/components/invitation/themes'
import { CUSTOM_PRICE, idr } from '@/lib/pricing'
import { liveTheme, useCatalog } from '@/lib/catalog'
import { api, errMsg } from '@/lib/api'
import { useToast } from '@/components/ui/Toast'
import type { Content, Invitation } from '@/lib/types'
import { STORY_SHOTS } from '@/components/invitation/story/looks'
import { withDemoPhotos } from '@/lib/sample'
import { StoryVideo } from '../StoryVideo'

const DESC: Record<string, string> = {
  sage: 'Daun & hijau lembut', jawa: 'Gunungan, batik, aksara Jawa', monokrom: 'Tipografi tegas hitam-putih', blush: 'Bunga merah muda',
  royal: 'Emas di navy gelap', rustic: 'Kraft & tali rami', bali: 'Gapura & janur', islami: 'Kubah & ornamen geometris',
  terracotta: 'Boho matahari terbenam', celestial: 'Bintang & bulan', dimensi: 'Cincin 3D mengikuti sentuhan',
  pixel: 'Game 8-bit, sprite bisa lompat', kubus: 'Kubus 3D berputar', arcade: 'Arcade ceria: pelangi, konfeti & hati', journey: 'Peta perjalanan yang bisa dimainkan',
  abu: 'Foto penuh, nuansa abu elegan', ivory: 'Foto dalam bingkai arch', film: 'Sampul majalah + strip film',
  mocha: 'Editorial hangat, aksen mocha', botani: 'Garden wedding, line-art botani', sampanye: 'Ballroom formal, bingkai garis ganda',
  romansa: 'Lembut & romantis, kartu membulat', biru: 'Biru muted, grid asimetris', burgundi: 'Resepsi malam, panel burgundy',
  kakao: 'Ilustrasi hangat nuansa oat', dongeng: 'Buku cerita botani', mauve: 'Romantis pink-mauve', lavender: 'Sketsa & cat air lavender',
  tanah: 'Earthy, bentuk organik', hutan: 'Beskap, kebaya & batik kawung',
  merpati: 'Merpati & cincin, stiker doodle', senja: 'Taman senja, nuansa peach', malam: 'Malam berbintang, emas & navy',
}

export function ThemeTab({ inv, setInv, content, setContent, goto }: EditorCtx) {
  const toast = useToast()
  const [busy, setBusy] = useState<string | null>(null)
  const [col, setCol] = useState<'all' | Collection>('all')
  const [tier, setTier] = useState<'all' | 'classic' | 'premium'>('all')
  const THEMES = useCatalog()
  const cur = liveTheme(THEMES, getTheme(inv.template))
  const shown = THEMES.filter((t) => (col === 'all' || t.collection === col) && (tier === 'all' || t.tier === tier))
  const choose = async (slug: string) => {
    if (slug === inv.template) return
    setBusy(slug)
    try {
      const r = await api<{ invitation: Invitation; requires_premium: boolean }>(`/v1/invitations/${inv.id}/template`, { method: 'PUT', body: { template: slug } })
      setInv(r.invitation)
      toast(getTheme(slug).family === 'custom' ? 'Mode Desain Sendiri dipilih: unggah desain Anda di tab Edit' : r.requires_premium ? 'Tema Premium dipasang untuk pratinjau (perlu upgrade untuk terbit)' : 'Tema diganti', r.requires_premium ? 'info' : 'ok')
    } catch (e) { toast(errMsg(e), 'err') } finally { setBusy(null) }
  }
  const locked = inv.package !== 'premium'
  return (
    <div className="stack">
      <div className="card" style={{ background: 'linear-gradient(135deg, #F3F6F1, #fff)' }}>
        <div className="card-head">
          <div><h2>Sudah punya desain sendiri?</h2><p className="small muted" style={{ margin: '4px 0 0', lineHeight: 1.55 }}>Bawa video atau halaman HTML undangan Anda, kami yang onlinekan lengkap dengan nama tamu, RSVP &amp; ucapan. Paket Desain Sendiri Rp{idr(CUSTOM_PRICE)}.</p></div>
        </div>
        <div className="theme-grid">
          {CUSTOM_THEMES.map((t) => {
            const sel = inv.template === t.slug
            return (
              <button key={t.slug} className={'theme-card' + (sel ? ' selected' : '')} onClick={() => choose(t.slug)} aria-pressed={sel} disabled={!!busy}>
                <div style={{ position: 'relative', background: t.thumb.bg }}>
                  <MiniCover template={t.slug} content={content} guest="Nama Tamu" />
                  {busy === t.slug && <div style={{ position: 'absolute', inset: 0, background: 'rgba(255,255,255,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><span className="spinner" style={{ width: 24, height: 24, color: 'var(--brand)' }} /></div>}
                  {sel && <span className="pill pill-green" style={{ position: 'absolute', top: 8, left: 8, fontSize: 10, background: 'var(--brand)', color: '#fff' }}>✓ DIPAKAI</span>}
                </div>
                <span style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <b style={{ fontSize: 14 }}>{t.name}</b>
                  <span className="tiny muted">{t.kind}</span>
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <div><h2>Pilih tema</h2><p className="small muted" style={{ margin: '4px 0 0' }}>Ganti tema tidak mengubah isi undangan. {inv.published_version > 0 ? 'Tema baru tayang setelah "Terbitkan perubahan".' : ''}</p></div>
          <div className="tabs-h" role="tablist" aria-label="Filter paket">
            {([['all', 'Semua paket'], ['classic', 'Basic'], ['premium', 'Premium']] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={tier === k} className={tier === k ? 'on' : ''} onClick={() => setTier(k)}>{l}</button>)}
          </div>
        </div>
        <div className="chips" role="group" aria-label="Koleksi tema" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '4px 0 16px' }}>
          {([['all', 'Semua koleksi', THEMES.length]] as [string, string, number][]).concat(COLLECTIONS.map((x) => [x.key, x.label, THEMES.filter((t) => t.collection === x.key).length])).map(([k, l, n]) => (
            <button key={k} type="button" aria-pressed={col === k} onClick={() => setCol(k as typeof col)} className="btn btn-sm" style={{ minHeight: 40, borderRadius: 999, border: '1px solid var(--line-2)', background: col === k ? 'var(--brand)' : '#fff', color: col === k ? '#fff' : 'var(--ink)', fontWeight: 600 }}>{l} <span style={{ opacity: 0.7, fontWeight: 500 }}>{n}</span></button>
          ))}
        </div>
        {col !== 'all' && <p className="small muted" style={{ margin: '-6px 0 14px' }}>{COLLECTIONS.find((x) => x.key === col)!.desc}</p>}
        {cur.family === 'illus' && (
          <div className="row" style={{ flexWrap: 'wrap', gap: 10, padding: '12px 14px', margin: '0 0 16px', borderRadius: 12, background: 'var(--cream-2)' }}>
            <span className="small" style={{ fontWeight: 600 }}>Ilustrasi mempelai wanita:</span>
            {([['veil', 'Veil'], ['hijab', 'Hijab']] as const).map(([k, l]) => {
              const on = brideHijab(cur.slug, content.bride_style) === (k === 'hijab')
              return <button key={k} type="button" aria-pressed={on} onClick={() => setContent((d) => ({ ...d, bride_style: k }))} className="btn btn-sm" style={{ minHeight: 40, borderRadius: 999, border: '1px solid var(--line-2)', background: on ? 'var(--brand)' : '#fff', color: on ? '#fff' : 'var(--ink)' }}>{l}</button>
            })}
          </div>
        )}
        {cur.family === 'story' && <StoryOptions content={content} setContent={setContent} />}
        {cur.family === 'story' && <StoryVideo inv={inv} />}
        <div className="theme-grid">
          {shown.map((t) => {
            const sel = inv.template === t.slug
            const lock = t.tier === 'premium' && locked
            return (
              <button key={t.slug} className={'theme-card' + (sel ? ' selected' : '')} onClick={() => choose(t.slug)} aria-pressed={sel} disabled={!!busy}>
                <div style={{ position: 'relative', background: t.thumb.bg }}>
                  <MiniCover template={t.slug} content={isPhotoFamily(t) ? withDemoPhotos(content) : content} guest="Nama Tamu" />
                  {isPhotoFamily(t) && t.tier !== 'premium' && <span className="pill" style={{ position: 'absolute', top: 8, right: 8, fontSize: 10, background: 'rgba(255,255,255,.92)', color: 'var(--ink)' }}>TEMA FOTO</span>}
                  {busy === t.slug && <div style={{ position: 'absolute', inset: 0, background: 'rgba(255,255,255,.6)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><span className="spinner" style={{ width: 24, height: 24, color: 'var(--brand)' }} /></div>}
                  {t.tier === 'premium' && <span className="pill" style={{ position: 'absolute', top: 8, right: 8, background: 'var(--gold)', color: 'var(--ink)', fontSize: 10 }}>{lock && <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>}PREMIUM</span>}
                  {sel && <span className="pill pill-green" style={{ position: 'absolute', top: 8, left: 8, fontSize: 10, background: 'var(--brand)', color: '#fff' }}>✓ DIPAKAI</span>}
                </div>
                <span style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <b style={{ fontSize: 14 }}>{t.no} · {t.name}</b>
                  <span className="tiny muted">{DESC[t.slug]}</span>
                </span>
              </button>
            )
          })}
        </div>
      </div>
      {inv.package === 'custom' && (
        <div className="quota basic">
          <div style={{ flex: 1, minWidth: 220 }}><b>Paket Desain Sendiri aktif</b><div className="small muted">Paket ini khusus untuk menerbitkan desain Anda sendiri (video atau HTML). Tema dari katalog kami bisa dipratinjau, tapi tidak bisa diterbitkan dengan paket ini.</div></div>
        </div>
      )}
      {locked && inv.package !== 'custom' && (
        <div className="quota basic">
          <div style={{ flex: 1, minWidth: 220 }}><b>Tema ilustrasi, 3D &amp; pixel khusus Premium</b><div className="small muted">Anda bisa mencoba &amp; pratinjau (dengan watermark). Untuk terbit, upgrade ke Premium.</div></div>
          <button className="btn btn-gold btn-sm" onClick={() => goto('bayar')}>{inv.paid_at ? 'Upgrade +Rp50.000' : 'Lihat paket'}</button>
        </div>
      )}
    </div>
  )
}

const chip = (on: boolean): React.CSSProperties => ({ minHeight: 40, borderRadius: 999, border: '1px solid var(--line-2)', background: on ? 'var(--brand)' : '#fff', color: on ? '#fff' : 'var(--ink)' })

/** Motion Story options: the couple's animals and which opening scenes play, in what order. */
function StoryOptions({ content, setContent }: { content: Content; setContent: (f: (d: Content) => Content) => void }) {
  const pet = content.story_pet || 'cat'
  const order = content.story_scenes?.length ? content.story_scenes : STORY_SHOTS.map((x) => x.key as string)
  const rest = STORY_SHOTS.filter((x) => !order.includes(x.key)).map((x) => x.key as string)
  const label = (k: string) => STORY_SHOTS.find((x) => x.key === k)?.label || k
  const save = (next: string[]) => setContent((d) => ({ ...d, story_scenes: next }))
  const move = (i: number, by: number) => {
    const n = [...order]
    const j = i + by
    if (j < 0 || j >= n.length) return
    ;[n[i], n[j]] = [n[j], n[i]]
    save(n)
  }
  return (
    <div className="stack" style={{ gap: 14, padding: '14px 16px', margin: '0 0 16px', borderRadius: 12, background: 'var(--cream-2)' }}>
      <div className="row" style={{ flexWrap: 'wrap', gap: 10 }}>
        <span className="small" style={{ fontWeight: 600 }}>Hewan peliharaan di cerita:</span>
        {([['cat', 'Kucing'], ['dog', 'Anjing'], ['rabbit', 'Kelinci'], ['none', 'Tanpa hewan']] as const).map(([k, l]) => (
          <button key={k} type="button" aria-pressed={pet === k} onClick={() => setContent((d) => ({ ...d, story_pet: k }))} className="btn btn-sm" style={chip(pet === k)}>{l}</button>
        ))}
      </div>
      <div>
        <div className="small" style={{ fontWeight: 600, marginBottom: 6 }}>Adegan pembuka (urutan diputar dari atas)</div>
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
          {order.map((k, i) => (
            <li key={k} className="row" style={{ gap: 8, padding: '6px 8px 6px 12px', borderRadius: 10, background: '#fff', border: '1px solid var(--line)' }}>
              <span className="small" style={{ flex: 1 }}><b>{i + 1}.</b> {label(k)}</span>
              <button type="button" className="btn btn-sm btn-ghost" aria-label={`Naikkan ${label(k)}`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
              <button type="button" className="btn btn-sm btn-ghost" aria-label={`Turunkan ${label(k)}`} disabled={i === order.length - 1} onClick={() => move(i, 1)}>↓</button>
              <button type="button" className="btn btn-sm btn-ghost" aria-label={`Sembunyikan ${label(k)}`} disabled={order.length === 1} onClick={() => save(order.filter((x) => x !== k))}>Sembunyikan</button>
            </li>
          ))}
        </ol>
        {rest.length > 0 && (
          <div className="row" style={{ flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
            <span className="tiny muted">Disembunyikan:</span>
            {rest.map((k) => <button key={k} type="button" className="btn btn-sm" style={chip(false)} onClick={() => save([...order, k])}>+ {label(k)}</button>)}
          </div>
        )}
        <p className="tiny muted" style={{ margin: '8px 0 0' }}>Nama tamu dari tautan undangan ditulis di keset depan pintu dan di amplop di ruang tamu.</p>
      </div>
    </div>
  )
}
