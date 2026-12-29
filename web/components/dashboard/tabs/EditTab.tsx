'use client'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { EditorCtx } from '../Editor'
import { DesignCard, designKind } from '../CustomDesign'
import type { Content, EventItem, Media } from '@/lib/types'
import { api, ApiError, errMsg } from '@/lib/api'
import { useToast } from '@/components/ui/Toast'
import { MUSIC_LIBRARY, isLibraryMusic } from '@/lib/music'
import { Modal } from '@/components/ui/Modal'
import { getTheme, isPhotoFamily } from '@/components/invitation/themes'

type Path = string

function Section({ title, desc, children, defaultOpen = true, badge }: { title: string; desc?: string; children: ReactNode; defaultOpen?: boolean; badge?: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="card" style={{ padding: 0 }}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '18px 22px', background: 'none', border: 0, cursor: 'pointer', textAlign: 'left' }}>
        <span style={{ flex: 1 }}><b style={{ fontSize: 17 }}>{title}</b>{desc && <span className="small muted" style={{ display: 'block', marginTop: 2 }}>{desc}</span>}</span>
        {badge}
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{ transition: 'transform .25s', transform: open ? 'rotate(180deg)' : 'none' }}><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && <div className="stack" style={{ padding: '0 22px 22px', animation: 'rise .3s ease both' }}>{children}</div>}
    </section>
  )
}

export function EditTab(ctx: EditorCtx) {
  const { inv, content: c, setContent, errors } = ctx
  const custom = !!designKind(inv.template)
  const set = useCallback((fn: (d: Content) => void) => setContent((cur) => { const d = structuredClone(cur); fn(d); return d }), [setContent])
  const err = (p: Path) => errors[p]
  const T = ({ label, path, value, onChange, max, placeholder, multiline, hint, type = 'text', rows = 3 }: { label: string; path: Path; value: string; onChange: (v: string) => void; max?: number; placeholder?: string; multiline?: boolean; hint?: string; type?: string; rows?: number }) => (
    <label className={'field' + (err(path) ? ' err' : '')}>
      <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>{label}{max && multiline ? <span className="hint">{value.length}/{max}</span> : null}</span>
      {multiline
        ? <textarea value={value} maxLength={max} rows={rows} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        : <input type={type} value={value} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />}
      {err(path) ? <span className="errtxt" role="alert">{err(path)}</span> : hint ? <span className="hint">{hint}</span> : null}
    </label>
  )
  const errCount = Object.keys(errors).length

  return (
    <div className="stack">
      {errCount > 0 && <div role="alert" className="card" style={{ background: 'var(--danger-soft)', borderColor: '#E3B9AE', color: 'var(--danger)', padding: 14, fontWeight: 600 }}>{errCount} isian perlu diperbaiki (ditandai merah).</div>}

      {custom && <DesignCard {...ctx} />}

      <Section title="Mempelai" desc={custom ? 'Nama panggilan tampil di sampul, judul tautan & kartu RSVP.' : 'Nama panggilan tampil besar di sampul.'} defaultOpen={!custom}>
        {(['bride', 'groom'] as const).map((k) => (
          <div key={k} className="stack" style={{ gap: 12 }}>
            <b className="small" style={{ color: 'var(--gold-ink)', letterSpacing: '.08em', textTransform: 'uppercase' }}>{k === 'bride' ? 'Mempelai wanita' : 'Mempelai pria'}</b>
            <div className="grid-2">
              {T({ label: 'Nama panggilan', path: `${k}.nickname`, value: c[k].nickname, max: 60, onChange: (v) => set((d) => { d[k].nickname = v }) })}
              {T({ label: 'Nama lengkap', path: `${k}.full_name`, value: c[k].full_name, max: 60, onChange: (v) => set((d) => { d[k].full_name = v }) })}
            </div>
            {T({ label: 'Orang tua', path: `${k}.parents`, value: c[k].parents, max: 120, placeholder: k === 'bride' ? 'Putri dari Bpk. … & Ibu …' : 'Putra dari Bpk. … & Ibu …', onChange: (v) => set((d) => { d[k].parents = v }) })}
            {T({ label: 'Instagram (opsional)', path: `${k}.instagram`, value: c[k].instagram, max: 31, placeholder: '@username', onChange: (v) => set((d) => { d[k].instagram = v.trim() }) })}
          </div>
        ))}
      </Section>

      <Section title="Acara" desc="Akad, pemberkatan, resepsi, ngunduh mantu — maksimal 4." badge={<span className="pill pill-gray">{c.events.length}/4</span>}>
        {err('events') && <span className="errtxt" role="alert">{err('events')}</span>}
        {c.events.map((e, i) => (
          <div key={i} className="repeat-item">
            <div className="repeat-head">
              <span>Acara {i + 1}</span>
              <span className="row" style={{ gap: 4 }}>
                <button className="icon-btn" aria-label="Naikkan" disabled={i === 0} onClick={() => set((d) => { [d.events[i - 1], d.events[i]] = [d.events[i], d.events[i - 1]] })}>↑</button>
                <button className="icon-btn" aria-label="Hapus acara" onClick={() => set((d) => { d.events.splice(i, 1) })}>✕</button>
              </span>
            </div>
            <div className="grid-2">
              {T({ label: 'Nama acara', path: `events.${i}.title`, value: e.title, max: 60, placeholder: 'Akad nikah', onChange: (v) => set((d) => { d.events[i].title = v }) })}
              {T({ label: 'Tanggal', path: `events.${i}.date`, value: e.date, type: 'date', onChange: (v) => set((d) => { d.events[i].date = v }) })}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 110px', gap: 12 }}>
              {T({ label: 'Mulai', path: `events.${i}.start`, value: e.start, type: 'time', onChange: (v) => set((d) => { d.events[i].start = v }) })}
              {T({ label: 'Selesai', path: `events.${i}.end`, value: e.end, type: 'time', hint: 'Kosongkan = selesai', onChange: (v) => set((d) => { d.events[i].end = v }) })}
              <label className={'field' + (err(`events.${i}.timezone`) ? ' err' : '')}>Zona
                <select value={e.timezone || 'WIB'} onChange={(ev) => set((d) => { d.events[i].timezone = ev.target.value })}><option>WIB</option><option>WITA</option><option>WIT</option></select>
              </label>
            </div>
            {T({ label: 'Nama tempat', path: `events.${i}.venue`, value: e.venue, max: 120, placeholder: 'Gedung / rumah / masjid', onChange: (v) => set((d) => { d.events[i].venue = v }) })}
            {T({ label: 'Alamat', path: `events.${i}.address`, value: e.address, max: 200, multiline: true, rows: 2, onChange: (v) => set((d) => { d.events[i].address = v }) })}
            {T({ label: 'Tautan Google Maps', path: `events.${i}.maps_url`, value: e.maps_url, max: 500, placeholder: 'https://maps.app.goo.gl/…', hint: 'Buka Google Maps → Bagikan → Salin link.', onChange: (v) => set((d) => { d.events[i].maps_url = v.trim() }) })}
          </div>
        ))}
        {c.events.length < 4 && (
          <button className="btn btn-ghost" onClick={() => set((d) => {
            const prev: EventItem | undefined = d.events[d.events.length - 1]
            d.events.push({ title: d.events.length === 0 ? 'Akad nikah' : 'Resepsi', date: prev?.date || '', start: '', end: '', timezone: prev?.timezone || 'WIB', venue: prev?.venue || '', address: prev?.address || '', maps_url: prev?.maps_url || '' })
          })}>+ Tambah acara</button>
        )}
      </Section>

      {!custom && <Section title="Foto & musik" desc="Foto sampul, foto mempelai, galeri (maks. 12), dan musik latar." badge={isPhotoFamily(getTheme(inv.template)) ? <span className="pill" style={{ background: '#F6EBD3', color: 'var(--gold-dark)' }}>Tema foto</span> : undefined}>
        <MediaManager invId={inv.id} content={c} set={set} errors={errors} photoTheme={isPhotoFamily(getTheme(inv.template))} />
      </Section>}

      {!custom && <><Section title="Kata pembuka & kutipan" defaultOpen={false}>
        {T({ label: 'Kata pembuka', path: 'opening', value: c.opening, max: 500, multiline: true, rows: 4, onChange: (v) => set((d) => { d.opening = v }) })}
        {T({ label: 'Kutipan / ayat (opsional)', path: 'quote', value: c.quote, max: 300, multiline: true, onChange: (v) => set((d) => { d.quote = v }) })}
      </Section>

      <Section title="Cerita cinta" desc="Timeline singkat. Di tema Journey jadi checkpoint peta." defaultOpen={false} badge={<span className="pill pill-gray">{c.story.length}/6</span>}>
        {c.story.map((s, i) => (
          <div key={i} className="repeat-item">
            <div className="repeat-head"><span>Momen {i + 1}</span><button className="icon-btn" aria-label="Hapus momen" onClick={() => set((d) => { d.story.splice(i, 1) })}>✕</button></div>
            <div className="grid-2">
              {T({ label: 'Waktu', path: `story.${i}.date`, value: s.date, max: 40, placeholder: '2019 · Bandung', onChange: (v) => set((d) => { d.story[i].date = v }) })}
              {T({ label: 'Judul', path: `story.${i}.title`, value: s.title, max: 60, placeholder: 'Pertama bertemu', onChange: (v) => set((d) => { d.story[i].title = v }) })}
            </div>
            {T({ label: 'Cerita', path: `story.${i}.text`, value: s.text, max: 500, multiline: true, onChange: (v) => set((d) => { d.story[i].text = v }) })}
          </div>
        ))}
        {c.story.length < 6 && <button className="btn btn-ghost" onClick={() => set((d) => { d.story.push({ date: '', title: '', text: '' }) })}>+ Tambah momen</button>}
      </Section></>}

      <Section title="Amplop digital" desc="Rekening / e-wallet untuk tanda kasih." defaultOpen={false}>
        <label className="switch"><input type="checkbox" checked={c.gifts_enabled} onChange={(e) => set((d) => { d.gifts_enabled = e.target.checked })} /><span className="track" />Tampilkan amplop digital</label>
        {c.gifts_enabled && <>
          <label className="check" style={{ background: 'var(--warn-soft)', padding: 12, borderRadius: 12 }}>
            <input type="checkbox" checked={c.gifts_consent} onChange={(e) => set((d) => { d.gifts_consent = e.target.checked })} />
            <span>Saya setuju nomor rekening ditampilkan ke siapa pun yang membuka undangan. <b>Wajib dicentang</b> agar amplop tampil.</span>
          </label>
          {c.gifts.map((g, i) => (
            <div key={i} className="repeat-item">
              <div className="repeat-head"><span>Rekening {i + 1}</span><button className="icon-btn" aria-label="Hapus rekening" onClick={() => set((d) => { d.gifts.splice(i, 1) })}>✕</button></div>
              <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: 12 }}>
                {T({ label: 'Bank / e-wallet', path: `gifts.${i}.bank`, value: g.bank, max: 40, placeholder: 'BCA', onChange: (v) => set((d) => { d.gifts[i].bank = v }) })}
                {T({ label: 'Nomor', path: `gifts.${i}.number`, value: g.number, max: 30, placeholder: '1234567890', onChange: (v) => set((d) => { d.gifts[i].number = v.replace(/[^\d]/g, '') }) })}
              </div>
              {T({ label: 'Atas nama', path: `gifts.${i}.holder`, value: g.holder, max: 60, onChange: (v) => set((d) => { d.gifts[i].holder = v }) })}
            </div>
          ))}
          {c.gifts.length < 3 && <button className="btn btn-ghost" onClick={() => set((d) => { d.gifts.push({ bank: '', number: '', holder: '' }) })}>+ Tambah rekening</button>}
        </>}
      </Section>

      <Section title="Fitur tamu" defaultOpen={false}>
        <label className="switch"><input type="checkbox" checked={c.rsvp_enabled} onChange={(e) => set((d) => { d.rsvp_enabled = e.target.checked })} /><span className="track" />RSVP (konfirmasi kehadiran)</label>
        <label className="switch"><input type="checkbox" checked={c.wishes_enabled} onChange={(e) => set((d) => { d.wishes_enabled = e.target.checked })} /><span className="track" />Buku ucapan</label>
      </Section>
    </div>
  )
}

// ---------------- media ----------------
type Uploading = { key: string; name: string; progress: number; kind: 'photo' | 'music'; error?: string }

function MediaManager({ invId, content: c, set, errors, photoTheme }: { invId: string; content: Content; set: (fn: (d: Content) => void) => void; errors: Record<string, string>; photoTheme: boolean }) {
  const toast = useToast()
  const [media, setMedia] = useState<Media[]>([])
  const [ups, setUps] = useState<Uploading[]>([])
  const [drag, setDrag] = useState(false)
  const photoIn = useRef<HTMLInputElement>(null)
  const musicIn = useRef<HTMLInputElement>(null)
  const refresh = useCallback(async () => {
    const r = await api<{ media: Media[] }>(`/v1/invitations/${invId}/media`)
    setMedia(r.media)
    return r.media
  }, [invId])
  useEffect(() => { refresh().catch(() => {}) }, [refresh])
  // poll while something is processing
  useEffect(() => {
    if (!media.some((m) => m.status === 'processing')) return
    const t = setInterval(() => refresh().catch(() => {}), 1500)
    return () => clearInterval(t)
  }, [media, refresh])

  const uploadOne = async (file: File, kind: 'photo' | 'music') => {
    const key = Math.random().toString(36).slice(2)
    setUps((u) => [...u, { key, name: file.name, progress: 0, kind }])
    const upd = (p: Partial<Uploading>) => setUps((u) => u.map((x) => (x.key === key ? { ...x, ...p } : x)))
    try {
      const r = await api<{ media_id: string; upload: { url: string; method: string; headers: Record<string, string> } }>(`/v1/invitations/${invId}/uploads`, { method: 'POST', body: { kind, content_type: file.type || (/\.mp3$/i.test(file.name) ? 'audio/mpeg' : /\.m4a$/i.test(file.name) ? 'audio/mp4' : ''), size: file.size } })
      await new Promise<void>((resolve, reject) => {
        const x = new XMLHttpRequest()
        x.open(r.upload.method || 'PUT', r.upload.url)
        Object.entries(r.upload.headers || {}).forEach(([k, v]) => { if (k.toLowerCase() !== 'content-length' && k.toLowerCase() !== 'host') x.setRequestHeader(k, v) })
        x.upload.onprogress = (e) => e.lengthComputable && upd({ progress: Math.round((e.loaded / e.total) * 100) })
        x.onload = () => (x.status < 300 ? resolve() : reject(new Error('Unggah gagal (' + x.status + ')')))
        x.onerror = () => reject(new Error('Koneksi terputus'))
        x.send(file)
      })
      await api(`/v1/invitations/${invId}/uploads/${r.media_id}/complete`, { method: 'POST' })
      setUps((u) => u.filter((x) => x.key !== key))
      // wait for the worker to finish, then auto-attach
      for (let i = 0; i < 40; i++) {
        const list = await refresh()
        const m = list.find((x) => x.id === r.media_id)
        if (m?.status === 'ready' && m.public_path) {
          const path = m.public_path
          if (kind === 'music') set((d) => { d.music.path = path; if (!d.music.title) d.music.title = file.name.replace(/\.[^.]+$/, '').slice(0, 80) })
          else set((d) => { if (!d.cover_photo) d.cover_photo = path; else if (d.gallery.length < 12 && !d.gallery.includes(path)) d.gallery.push(path) })
          return
        }
        if (m?.status === 'rejected') { toast(`${file.name}: ${m.reject_reason || 'file ditolak'}`, 'err'); return }
        await new Promise((res) => setTimeout(res, 1200))
      }
    } catch (e) {
      const msg = e instanceof ApiError ? (e.fields ? Object.values(e.fields)[0] : e.message) : e instanceof Error ? e.message : errMsg(e)
      upd({ error: msg })
      setTimeout(() => setUps((u) => u.filter((x) => x.key !== key)), 4000)
    }
  }
  const pick = (files: FileList | null, kind: 'photo' | 'music') => {
    if (!files) return
    Array.from(files).forEach((f) => uploadOne(f, kind))
  }
  const remove = async (m: Media) => {
    const p = m.public_path
    set((d) => {
      if (d.cover_photo === p) d.cover_photo = ''
      for (const k of SLOT_KEYS) if (d[k] === p) d[k] = ''
      d.story.forEach((st) => { if (st.photo === p) st.photo = '' })
      d.gallery = d.gallery.filter((g) => g !== p)
      if (d.music.path === p) d.music = { path: '', title: '' }
    })
    await api(`/v1/invitations/${invId}/media/${m.id}`, { method: 'DELETE' }).catch((e) => toast(errMsg(e), 'err'))
    refresh().catch(() => {})
  }
  const previewRef = useRef<HTMLAudioElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const togglePreview = (src: string) => {
    const a = previewRef.current
    if (!a) return
    if (preview === src) { a.pause(); setPreview(null); return }
    a.src = src
    a.currentTime = 0
    a.play().then(() => setPreview(src)).catch(() => setPreview(null))
  }
  useEffect(() => () => previewRef.current?.pause(), [])
  const photos = media.filter((m) => m.kind === 'photo')
  const music = media.filter((m) => m.kind === 'music')

  return (
    <div className="stack">
      <div className={'upload-drop' + (drag ? ' drag' : '')} role="button" tabIndex={0}
        onClick={() => photoIn.current?.click()} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && photoIn.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files, 'photo') }}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--brand)" strokeWidth="1.8" aria-hidden="true"><path d="M12 16V4M6 10l6-6 6 6" /><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" /></svg>
        <div style={{ fontWeight: 700, marginTop: 6 }}>Tarik foto ke sini atau klik untuk pilih</div>
        <div className="tiny muted">JPEG/PNG/WebP · maks. 5 MB per foto, 20 foto · foto pertama jadi sampul · metadata lokasi (EXIF) dihapus otomatis</div>
        <input ref={photoIn} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { pick(e.target.files, 'photo'); e.target.value = '' }} />
      </div>
      {(errors.cover_photo || errors.gallery) && <span className="errtxt">{errors.cover_photo || errors.gallery}</span>}
      {(photos.length > 0 || ups.some((u) => u.kind === 'photo')) && (
        <div className="media-grid">
          {photos.map((m) => {
            const p = m.public_path || ''
            const isCover = !!p && c.cover_photo === p
            const inGal = c.gallery.includes(p)
            return (
              <div key={m.id} className={'media-item' + (isCover ? ' cover' : inGal ? ' on' : '')} style={{ animation: 'pop .3s ease' }}>
                {m.status === 'ready' && m.thumb_path ? <img src={m.thumb_path} alt="" /> : (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', flexDirection: 'column', gap: 4, fontSize: 11, color: m.status === 'rejected' ? 'var(--danger)' : 'var(--ink-2)', padding: 6, textAlign: 'center' }}>
                    {m.status === 'processing' ? <><span className="spinner" />Memproses</> : m.reject_reason || 'Ditolak'}
                  </div>
                )}
                {isCover && <span className="badge">SAMPUL</span>}
                {!isCover && inGal && <span className="badge" style={{ background: 'var(--brand)', color: '#fff' }}>GALERI</span>}
                <div className="mi-actions">
                  {m.status === 'ready' && !isCover && <button title="Jadikan sampul" aria-label="Jadikan sampul" onClick={() => set((d) => { d.cover_photo = p })}>★</button>}
                  {m.status === 'ready' && <button title={inGal ? 'Keluarkan dari galeri' : 'Masukkan ke galeri'} aria-label={inGal ? 'Keluarkan dari galeri' : 'Masukkan ke galeri'} onClick={() => set((d) => { d.gallery = inGal ? d.gallery.filter((g) => g !== p) : d.gallery.length < 12 ? [...d.gallery, p] : d.gallery })}>{inGal ? '−' : '+'}</button>}
                  <button title="Hapus" aria-label="Hapus foto" onClick={() => remove(m)}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#B42318" strokeWidth="2" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" /></svg></button>
                </div>
              </div>
            )
          })}
          {ups.filter((u) => u.kind === 'photo').map((u) => <UploadTile key={u.key} u={u} />)}
        </div>
      )}
      <PhotoSlots content={c} set={set} errors={errors} photos={photos.filter((m) => m.status === 'ready' && m.public_path)} emphasize={photoTheme} />
      <div className="stack" style={{ borderTop: '1px solid var(--line)', paddingTop: 14, gap: 10 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <b className="small">Musik latar</b>
          <span className="tiny muted">Diputar setelah tamu membuka sampul</span>
        </div>
        <div role="radiogroup" aria-label="Pilih musik latar" className="stack" style={{ gap: 8 }}>
          {MUSIC_LIBRARY.map((t) => (
            <MusicOption key={t.path} title={t.title} sub={`${t.mood} · ${t.length}`} src={t.path} badge={t.path === MUSIC_LIBRARY[0].path ? 'Default' : undefined}
              on={c.music.path === t.path} onPick={() => set((d) => { d.music = { path: t.path, title: t.title } })} playing={preview === t.path} onPreview={() => togglePreview(t.path)} />
          ))}
          {music.filter((m) => m.status === 'ready' && m.public_path).map((m) => (
            <MusicOption key={m.id} title={c.music.path === m.public_path && c.music.title ? c.music.title : 'Lagu unggahan'} sub="Unggahan Anda" src={m.public_path!}
              on={c.music.path === m.public_path} onPick={() => set((d) => { d.music = { path: m.public_path!, title: d.music.path === m.public_path ? d.music.title : '' } })}
              playing={preview === m.public_path} onPreview={() => togglePreview(m.public_path!)} onDelete={() => remove(m)} />
          ))}
          {music.filter((m) => m.status !== 'ready').map((m) => (
            <div key={m.id} className="row small" style={{ padding: '8px 12px', borderRadius: 12, background: m.status === 'rejected' ? 'var(--danger-soft)' : 'var(--cream-2)' }}>
              {m.status === 'processing' ? <><span className="spinner" />Memproses lagu…</> : <span style={{ color: 'var(--danger)' }}>{m.reject_reason || 'Ditolak'}</span>}
              <span className="spacer" /><button className="btn btn-ghost btn-sm" onClick={() => remove(m)}>Hapus</button>
            </div>
          ))}
          {ups.filter((u) => u.kind === 'music').map((u) => <div key={u.key} className="small" style={{ padding: '8px 12px' }}>{u.error ? <span style={{ color: 'var(--danger)' }}>{u.name}: {u.error}</span> : <>Mengunggah {u.name} · {u.progress}%</>}</div>)}
          <MusicOption title="Tanpa musik" sub="Undangan tanpa musik latar" on={!c.music.path} onPick={() => set((d) => { d.music = { path: '', title: '' } })} />
        </div>
        {c.music.path && !isLibraryMusic(c.music.path) && (
          <label className="field">Judul lagu unggahan<input value={c.music.title} maxLength={80} onChange={(e) => set((d) => { d.music.title = e.target.value })} placeholder="Judul lagu" /></label>
        )}
        <div className="row">
          <button className="btn btn-ghost btn-sm" onClick={() => musicIn.current?.click()}>+ Unggah lagu sendiri</button>
          <span className="tiny muted">MP3/M4A · maks. 10 MB · pastikan Anda berhak memakai lagunya</span>
        </div>
        <span className="tiny muted">Lagu bawaan: rekaman karya klasik berlisensi bebas — <a href="/music/CREDITS.txt" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--gold-dark)' }}>sumber & lisensi</a></span>
        <input ref={musicIn} type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,.mp3,.m4a" hidden onChange={(e) => { pick(e.target.files, 'music'); e.target.value = '' }} />
        <audio ref={previewRef} onEnded={() => setPreview(null)} preload="none" />
      </div>
    </div>
  )
}

// ---------------- photo slots (used by photo themes 16–18) ----------------
const SLOT_KEYS = ['bride_photo', 'groom_photo', 'couple_photo', 'event_bg_photo', 'closing_photo'] as const
type SlotKey = 'cover_photo' | (typeof SLOT_KEYS)[number]
const SLOTS: { key: SlotKey; label: string; hint: string }[] = [
  { key: 'cover_photo', label: 'Sampul', hint: 'Pembuka · semua tema' },
  { key: 'bride_photo', label: 'Mempelai wanita', hint: 'Di atas nama · semua tema' },
  { key: 'groom_photo', label: 'Mempelai pria', hint: 'Di atas nama · semua tema' },
  { key: 'couple_photo', label: 'Foto berdua', hint: 'Love Story / penutup · semua tema' },
  { key: 'event_bg_photo', label: 'Latar acara', hint: 'Khusus tema foto 16–18' },
  { key: 'closing_photo', label: 'Penutup', hint: 'Khusus tema foto 16–24' },
]

function PhotoSlots({ content: c, set, errors, photos, emphasize }: { content: Content; set: (fn: (d: Content) => void) => void; errors: Record<string, string>; photos: Media[]; emphasize: boolean }) {
  const [picking, setPicking] = useState<{ key: SlotKey } | { story: number } | null>(null)
  const [open, setOpen] = useState(emphasize)
  useEffect(() => { if (emphasize) setOpen(true) }, [emphasize])
  const thumbFor = (path?: string) => (path ? photos.find((m) => m.public_path === path)?.thumb_path || path.replace(/\.jpg$/, '_t.jpg') : '')
  const current = picking ? ('key' in picking ? c[picking.key] : c.story[picking.story]?.photo) || '' : ''
  const assign = (path: string) => {
    if (!picking) return
    set((d) => { if ('key' in picking) d[picking.key] = path; else if (d.story[picking.story]) d.story[picking.story].photo = path })
    setPicking(null)
  }
  const filled = SLOTS.filter((s) => c[s.key]).length
  const tile = (id: string, label: string, hint: string, path: string | undefined, onPick: () => void, onClear: () => void, error?: string) => (
    <div key={id} className="slot-tile">
      <button type="button" className={'slot-thumb' + (path ? ' has' : '')} onClick={onPick} aria-label={`${path ? 'Ganti' : 'Pilih'} foto ${label}`} disabled={!photos.length}>
        {path ? <img src={thumbFor(path)} alt="" /> : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>}
      </button>
      <span style={{ minWidth: 0, flex: 1 }}>
        <b className="small" style={{ display: 'block' }}>{label}</b>
        <span className="tiny muted">{error ? <span className="errtxt">{error}</span> : hint}</span>
      </span>
      {path && <button type="button" className="icon-btn" onClick={onClear} aria-label={`Kosongkan foto ${label}`} title="Kosongkan">✕</button>}
    </div>
  )
  return (
    <div className="stack" style={{ gap: 10, borderTop: '1px solid var(--line)', paddingTop: 14 }}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="row" style={{ justifyContent: 'space-between', background: 'none', border: 0, padding: 0, cursor: 'pointer', textAlign: 'left', minHeight: 32 }}>
        <span><b className="small">Foto per bagian</b> <span className="pill pill-gray" style={{ marginLeft: 6 }}>{filled}/{SLOTS.length}</span></span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{ transition: 'transform .25s', transform: open ? 'rotate(180deg)' : 'none' }}><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && <>
        <span className="tiny muted">{emphasize ? 'Tema foto Anda memakai foto-foto ini. Slot kosong tampil sebagai warna polos.' : 'Foto mempelai, foto berdua, dan foto cerita tampil di semua tema; latar acara khusus tema 16–18, foto penutup khusus tema foto 16–24.'}{!photos.length && ' Unggah foto dulu di atas.'}</span>
        <div className="slot-grid">
          {SLOTS.map((s) => tile(s.key, s.label, s.hint, c[s.key], () => setPicking({ key: s.key }), () => set((d) => { d[s.key] = '' }), errors[s.key]))}
          {c.story.map((st, i) => tile('story' + i, `Cerita ${i + 1}${st.title ? ' · ' + st.title : ''}`, 'Di timeline cerita · semua tema', st.photo, () => setPicking({ story: i }), () => set((d) => { d.story[i].photo = '' }), errors[`story.${i}.photo`]))}
        </div>
      </>}
      <Modal open={!!picking} onClose={() => setPicking(null)} title={picking ? `Pilih foto · ${'key' in picking ? SLOTS.find((s) => s.key === picking.key)?.label : `Cerita ${picking.story + 1}`}` : ''} width={560}>
        <div className="media-grid" style={{ marginTop: 12 }}>
          {photos.map((m) => {
            const p = m.public_path || ''
            return (
              <button key={m.id} type="button" className={'media-item' + (p === current ? ' cover' : '')} onClick={() => assign(p)} aria-pressed={p === current} style={{ padding: 0, cursor: 'pointer' }}>
                {m.thumb_path && <img src={m.thumb_path} alt="" />}
                {p === current && <span className="badge">DIPAKAI</span>}
              </button>
            )
          })}
        </div>
        {current && <button className="btn btn-ghost" style={{ marginTop: 14 }} onClick={() => assign('')}>Kosongkan slot</button>}
      </Modal>
    </div>
  )
}

function MusicOption({ title, sub, src, on, onPick, playing, onPreview, onDelete, badge }: { title: string; sub: string; src?: string; on: boolean; onPick: () => void; playing?: boolean; onPreview?: () => void; onDelete?: () => void; badge?: string }) {
  return (
    <div className={'pay-method' + (on ? ' on' : '')} style={{ padding: '8px 10px', minHeight: 56, cursor: 'default' }}>
      {src && onPreview ? (
        <button type="button" onClick={onPreview} aria-label={(playing ? 'Hentikan ' : 'Dengarkan ') + title}
          style={{ width: 40, height: 40, borderRadius: '50%', border: 0, flex: 'none', cursor: 'pointer', background: playing ? 'var(--brand)' : 'var(--brand-soft)', color: playing ? '#fff' : 'var(--brand)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {playing
            ? <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
            : <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>}
        </button>
      ) : <span style={{ width: 40, height: 40, flex: 'none', borderRadius: '50%', background: '#EEEBE5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink-3)' }} aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><path d="M2 2l20 20" /></svg></span>}
      <button type="button" role="radio" aria-checked={on} onClick={onPick} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 10, background: 'none', border: 0, padding: '4px 0', textAlign: 'left', cursor: 'pointer', minHeight: 44 }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <b style={{ fontSize: 14, display: 'flex', gap: 8, alignItems: 'center' }}>{title}{badge && <span className="pill pill-gold" style={{ fontSize: 10, padding: '2px 8px' }}>{badge}</span>}{playing && <span className="eq" aria-hidden="true"><i /><i /><i /></span>}</b>
          <span className="tiny muted">{sub}</span>
        </span>
        <span aria-hidden="true" style={{ width: 20, height: 20, borderRadius: '50%', flex: 'none', border: `2px solid ${on ? 'var(--brand)' : 'var(--line-2)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{on && <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--brand)' }} />}</span>
      </button>
      {onDelete && <button type="button" className="icon-btn" onClick={onDelete} aria-label={'Hapus ' + title} style={{ width: 36, height: 36 }}>✕</button>}
    </div>
  )
}

function UploadTile({ u }: { u: Uploading }) {
  return (
    <div className="media-item" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 8, background: '#F4F1EB' }}>
      {u.error ? <span className="tiny" style={{ color: 'var(--danger)', textAlign: 'center' }}>{u.error}</span> : <>
        <span className="tiny muted" style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.name}</span>
        <div style={{ width: '80%', height: 6, borderRadius: 3, background: '#E2DCD0', overflow: 'hidden' }}><div style={{ width: u.progress + '%', height: '100%', background: 'var(--brand)', transition: 'width .2s' }} /></div>
        <span className="tiny">{u.progress}%</span>
      </>}
    </div>
  )
}
