'use client'
import Link from 'next/link'
import { useEffect, useState, type CSSProperties } from 'react'
import { Logo } from '@/components/ui/Logo'
import { MiniCover } from '@/components/invitation/MiniCover'
import { COLLECTIONS, getTheme, type Collection } from '@/components/invitation/themes'
import { liveTheme, useCatalog } from '@/lib/catalog'
import { SAMPLE, SAMPLE_GUEST } from '@/lib/sample'
import { CUSTOM_PRICE, PRICES, Was, idr, pct } from '@/lib/pricing'

const serif = 'var(--f-cormorant), Georgia, serif'
const check = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2F4A3A" strokeWidth="2" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>
const SLIDES = ['sage', 'abu', 'jawa', 'pixel', 'film', 'dimensi', 'celestial', 'kubus']

function Petals({ n }: { n: number }) {
  return (
    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
      {Array.from({ length: n }, (_, i) => (
        <svg key={i} width="18" height="22" viewBox="0 0 18 22" style={{ position: 'absolute', top: 0, left: `${(i * 137) % 100}%`, opacity: 0, animation: `petal ${9 + (i % 5) * 2}s linear ${i * 1.3}s infinite` }}>
          <path d="M9 0C15 6 17 14 9 22C1 14 3 6 9 0z" fill={['#D9B77E', '#E9A0B8', '#A9C2AE'][i % 3]} />
        </svg>
      ))}
    </div>
  )
}

/** Little illustrations for the "Desain Sendiri" card: a phone playing a video, and a page of markup. */
function MiniPlayer() {
  return (
    <div aria-hidden="true" style={{ position: 'relative', height: 96, borderRadius: 12, background: 'linear-gradient(160deg, #3A2F27, #14110F)', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: '50%', top: '42%', transform: 'translate(-50%,-50%)', width: 34, height: 34, borderRadius: 999, background: 'rgba(255,255,255,0.9)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="#14110F"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" /></svg>
      </div>
      <div style={{ position: 'absolute', left: 10, right: 10, bottom: 10, height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.25)' }}><div style={{ width: '38%', height: '100%', borderRadius: 2, background: '#D9B77E', animation: 'fill 6s ease-in-out infinite' }} /></div>
    </div>
  )
}
function MiniCode() {
  const line = (w: string, c: string, ml = 0) => <div style={{ height: 6, width: w, marginLeft: ml, borderRadius: 3, background: c }} />
  return (
    <div aria-hidden="true" style={{ height: 96, borderRadius: 12, background: '#1F2A24', padding: '12px 12px', display: 'flex', flexDirection: 'column', gap: 7, fontFamily: 'ui-monospace, monospace' }}>
      <span style={{ fontSize: 11, color: '#D9B77E', lineHeight: 1 }}>&lt;html&gt;</span>
      {line('70%', '#4C6B58', 10)}{line('52%', '#B9C7B5', 10)}{line('64%', '#4C6B58', 18)}{line('40%', '#D9B77E', 18)}
    </div>
  )
}

function Eyebrow({ children, color = '#8A5A12' }: { children: React.ReactNode; color?: string }) {
  return <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color }}>{children}</span>
}

export default function Landing({ loggedIn }: { loggedIn: boolean }) {
  const [slide, setSlide] = useState(0)
  const [paused, setPaused] = useState(false)
  const [filter, setFilter] = useState<'all' | Collection>('all')
  const [faq, setFaq] = useState(0)
  const [navOpen, setNavOpen] = useState(false)
  useEffect(() => {
    if (paused) return
    const t = setInterval(() => setSlide((s) => (s + 1) % SLIDES.length), 3200)
    return () => clearInterval(t)
  }, [paused])
  const THEMES = useCatalog()
  const slideT = liveTheme(THEMES, getTheme(SLIDES[slide]))
  const shown = THEMES.filter((t) => filter === 'all' || t.collection === filter)
  const cta = loggedIn ? '/dashboard' : '/masuk'
  const sec: CSSProperties = { maxWidth: 1200, margin: '0 auto', padding: '96px 24px' }
  const h2: CSSProperties = { margin: 0, fontFamily: serif, fontSize: 'clamp(36px, 5vw, 52px)', fontWeight: 700, lineHeight: 1.05 }

  return (
    <div style={{ color: '#1F2A24', background: '#FBF8F3', overflowX: 'hidden' }}>
      <header style={{ position: 'sticky', top: 0, zIndex: 40, background: 'rgba(251,248,243,0.88)', backdropFilter: 'blur(10px)', borderBottom: '1px solid #ECE6DC' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '12px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <Logo />
          <nav className="land-nav" data-open={navOpen} aria-label="Navigasi utama">
            {[['#cara', 'Cara kerja'], ['#tema', 'Tema'], ['#desain-sendiri', 'Desain sendiri'], ['#harga', 'Harga'], ['#faq', 'FAQ']].map(([h, l]) => <a key={h} href={h} onClick={() => setNavOpen(false)} style={{ textDecoration: 'none', fontWeight: 500 }}>{l}</a>)}
            {!loggedIn && <Link href="/masuk" style={{ textDecoration: 'none', fontWeight: 600 }}>Masuk</Link>}
            <Link href={cta} className="btn btn-primary">{loggedIn ? 'Dashboard' : 'Mulai gratis'}</Link>
          </nav>
          <button className="icon-btn land-burger" aria-label="Menu" aria-expanded={navOpen} onClick={() => setNavOpen(!navOpen)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
        </div>
      </header>

      {/* HERO */}
      <section id="top" style={{ position: 'relative', overflow: 'hidden' }}>
        <Petals n={10} />
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '64px 24px 88px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 56, position: 'relative' }}>
          <div style={{ flex: '1 1 480px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 24 }}>
            <span className="rise" style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#2F4A3A', background: '#E6EDE7', padding: '9px 16px', borderRadius: 999 }}>
              <span style={{ position: 'relative', width: 8, height: 8 }}><span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: '#3FA36A', animation: 'ping 1.6s ease-out infinite' }} /><span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: '#3FA36A' }} /></span>
              Undangan jadi dalam 10 menit
            </span>
            <h1 className="rise d1" style={{ margin: 0, fontFamily: serif, fontWeight: 700, fontSize: 'clamp(46px, 6vw, 80px)', lineHeight: 1, letterSpacing: '-0.01em' }}>Bikin undangan sekarang se-sat-set ini loh!!!</h1>
            <div style={{ height: 6, width: 220, background: '#D9B77E', borderRadius: 3, transformOrigin: 'left', animation: 'swipe .8s .6s ease both' }} />
            <p className="rise d2" style={{ margin: 0, fontSize: 18, lineHeight: 1.65, color: '#4A5650', maxWidth: 520 }}>Pilih tema, isi nama &amp; jadwal, langsung sebar ke WhatsApp tamu. RSVP, ucapan, peta, dan amplop digital sudah siap pakai. Bayar sekali, promo mulai <Was k="basic" style={{ color: '#7A847E' }} /> <b style={{ color: '#1F2A24' }}>Rp25.000</b>.</p>
            <div className="rise d3" style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <Link href={cta} className="lift" style={{ position: 'relative', overflow: 'hidden', textDecoration: 'none', background: '#2F4A3A', color: '#FFFFFF', fontWeight: 700, fontSize: 16, padding: '18px 30px', borderRadius: 999, display: 'flex', alignItems: 'center', gap: 10 }}>
                Buat undangan sekarang<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                <span aria-hidden="true" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '40%', background: 'rgba(255,255,255,0.22)', animation: 'shine 3.2s ease-in-out infinite' }} />
              </Link>
              <a href="#tema" className="lift" style={{ textDecoration: 'none', color: '#2F4A3A', fontWeight: 700, fontSize: 16, padding: '18px 30px', borderRadius: 999, border: '1.5px solid #C9D3CB', background: '#FFFFFF' }}>Lihat {THEMES.length} tema</a>
            </div>
            <div className="rise d4" style={{ display: 'flex', flexWrap: 'wrap', gap: 22, fontSize: 14, color: '#4A5650' }}>
              {['Tanpa langganan', 'Pratinjau gratis', 'Tema 3D & pixel'].map((x) => <span key={x} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>{check}{x}</span>)}
            </div>
            <a href="#desain-sendiri" className="rise d4" style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 10, fontSize: 15, color: '#1F2A24', textDecoration: 'none', padding: '10px 16px 10px 10px', borderRadius: 999, background: '#FFFFFF', border: '1px solid #ECE6DC' }}>
              <span style={{ fontSize: 12, fontWeight: 800, color: '#FFFFFF', background: '#B07A1E', padding: '4px 10px', borderRadius: 999 }}>BARU</span>
              Sudah punya desain undangan sendiri? <b style={{ color: '#2F4A3A' }}>Kami bantu onlinekan →</b>
            </a>
          </div>

          <div className="rise d2" style={{ flex: '1 1 380px', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, position: 'relative' }} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
            <div aria-hidden="true" style={{ position: 'absolute', width: 440, maxWidth: '110%', aspectRatio: '1', borderRadius: '50%', border: '2px dashed #C9D3CB', top: 30, animation: 'spin 40s linear infinite' }} />
            <div aria-hidden="true" style={{ position: 'absolute', width: 360, maxWidth: '90%', aspectRatio: '1', borderRadius: '50%', background: '#E6EDE7', top: 70 }} />
            <div style={{ position: 'relative', animation: 'floaty 5s ease-in-out infinite' }}>
              <div style={{ position: 'relative', width: 290, height: 560, borderRadius: 44, background: '#1F2A24', padding: 12, boxShadow: '0 40px 80px rgba(31,42,36,0.25)' }}>
                <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 34, overflow: 'hidden', background: '#fff' }}>
                  {SLIDES.map((s, i) => (
                    <div key={s} style={{ position: 'absolute', inset: 0, transition: 'opacity .7s ease, transform .7s ease', opacity: i === slide ? 1 : 0, transform: `scale(${i === slide ? 1 : 1.06})` }}>
                      <MiniCover template={s} content={SAMPLE} guest={SAMPLE_GUEST} className="" style={{ position: 'absolute', inset: 0, overflow: 'hidden' }} />
                    </div>
                  ))}
                </div>
              </div>
              <div className="lift hero-chip" style={{ left: -96, top: 120, animation: 'floaty 4s .5s ease-in-out infinite' }}>
                <span style={{ width: 34, height: 34, borderRadius: 10, background: '#E6EDE7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2F4A3A" strokeWidth="2" aria-hidden="true"><path d="M9 11l3 3 8-8" /><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" /></svg></span>
                <span><b style={{ display: 'block' }}>RSVP masuk</b>Budi · Hadir 2 orang</span>
              </div>
              <div className="lift hero-chip" style={{ right: -84, top: 300, animation: 'floaty 4.5s 1s ease-in-out infinite' }}>
                <span style={{ width: 34, height: 34, borderRadius: 10, background: '#FBF3E6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#B07A1E" strokeWidth="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg></span>
                <span><b style={{ display: 'block' }}>Ucapan baru</b>“Selamat ya!”</span>
              </div>
              <div className="lift hero-chip" style={{ left: -60, bottom: 40, background: '#2F4A3A', color: '#FFFFFF', fontWeight: 600, animation: 'floaty 5s 1.5s ease-in-out infinite' }}>Terkirim ke 120 tamu via WhatsApp</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, position: 'relative' }}>
              <span aria-live="polite" style={{ fontSize: 14, fontWeight: 600, color: '#4A5650', minWidth: 170, textAlign: 'right' }}>{slideT.name}{slideT.tier === 'premium' ? ' · Premium' : ''}</span>
              <div style={{ display: 'flex', gap: 6 }}>
                {SLIDES.map((s, i) => <button key={s} onClick={() => setSlide(i)} aria-label={`Tampilkan ${s}`} aria-current={i === slide} style={{ width: i === slide ? 28 : 10, height: 10, borderRadius: 5, border: 0, padding: 0, cursor: 'pointer', transition: 'width .3s ease', background: i === slide ? '#2F4A3A' : '#C9D3CB' }} />)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MARQUEE */}
      <div style={{ background: '#2F4A3A', color: '#E6EDE7', overflow: 'hidden', padding: '18px 0' }} aria-hidden="true">
        <div style={{ display: 'flex', width: 'max-content', animation: 'marquee 30s linear infinite' }}>
          {[...THEMES, ...THEMES].map((t, i) => (
            <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 22, paddingRight: 22, fontFamily: serif, fontSize: 26, fontStyle: 'italic', whiteSpace: 'nowrap' }}>
              {t.name}<svg width="14" height="14" viewBox="0 0 24 24" fill="#D9B77E"><path d="M12 2l2.4 7.6H22l-6.2 4.5 2.4 7.6L12 17l-6.2 4.7 2.4-7.6L2 9.6h7.6z" /></svg>
            </span>
          ))}
        </div>
      </div>

      {/* CARA KERJA */}
      <section id="cara" style={{ ...sec, display: 'flex', flexDirection: 'column', gap: 48 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, textAlign: 'center', alignItems: 'center' }}>
          <Eyebrow>Cara kerja</Eyebrow>
          <h2 style={h2}>Tiga langkah, undangan langsung jadi</h2>
        </div>
        <div style={{ height: 6, borderRadius: 3, background: '#ECE6DC', overflow: 'hidden' }} aria-hidden="true"><div style={{ height: '100%', background: '#2F4A3A', borderRadius: 3, animation: 'fill 5s ease-in-out infinite' }} /></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 24 }}>
          {[
            ['01', 'Pilih tema', `${THEMES.length} tema: klasik, adat, foto editorial, ilustrasi pasangan, sampai 3D & pixel animasi. Ganti kapan saja.`, '± 1 menit'],
            ['02', 'Isi data & foto', 'Nama mempelai, jadwal akad & resepsi, lokasi, galeri, musik. Pratinjau langsung berubah.', '± 7 menit'],
            ['03', 'Bayar & sebar', 'Terbitkan, lalu kirim tautan dengan nama tamu otomatis lewat WhatsApp.', '± 2 menit · Selesai!'],
          ].map(([n, t, d, m], i) => (
            <div key={n} className="lift" style={{ padding: 32, borderRadius: 24, background: i === 2 ? '#2F4A3A' : '#FFFFFF', color: i === 2 ? '#FFFFFF' : undefined, border: i === 2 ? 0 : '1px solid #ECE6DC', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <span style={{ fontFamily: serif, fontSize: 64, fontWeight: 700, lineHeight: 0.8, color: '#D9B77E' }}>{n}</span>
              <h3 style={{ margin: 0, fontSize: 22 }}>{t}</h3>
              <p style={{ margin: 0, color: i === 2 ? '#D5DFD7' : '#4A5650', lineHeight: 1.6 }}>{d}</p>
              <span style={{ fontSize: 13, fontWeight: 700, color: i === 2 ? '#D9B77E' : '#2F4A3A' }}>{m}</span>
            </div>
          ))}
        </div>
      </section>

      {/* DESAIN SENDIRI */}
      <section id="desain-sendiri" style={{ ...sec, display: 'flex', flexDirection: 'column', gap: 40, paddingTop: 24 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, textAlign: 'center', alignItems: 'center' }}>
          <Eyebrow>Dua cara, sama mudahnya</Eyebrow>
          <h2 style={{ ...h2, maxWidth: 860 }}>Mau dari template, atau sudah punya desain undangan sendiri?</h2>
          <p style={{ margin: 0, fontSize: 18, color: '#4A5650', maxWidth: 640, lineHeight: 1.6 }}>Desain sudah dibuatkan teman, desainer, atau dibuat sendiri? <b style={{ color: '#1F2A24' }}>Kami bantu onlinekan</b>, lengkap dengan nama tamu, RSVP, ucapan &amp; amplop digital.</p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 24 }}>
          <div className="lift" style={{ padding: 32, borderRadius: 28, background: '#FFFFFF', border: '1px solid #ECE6DC', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: '0.08em', color: '#2F4A3A' }}>PILIHAN 1</span>
            <h3 style={{ margin: 0, fontSize: 26, fontFamily: serif }}>Pilih dari template</h3>
            <p style={{ margin: 0, color: '#4A5650', lineHeight: 1.6 }}>{THEMES.length} tema siap pakai: klasik, adat, foto editorial, ilustrasi, cerita bergerak, sampai 3D &amp; pixel. Tinggal isi data, langsung jadi.</p>
            <div style={{ display: 'flex', gap: 8, margin: '4px 0' }} aria-hidden="true">
              {SLIDES.slice(0, 3).map((t) => <div key={t} style={{ flex: 1, aspectRatio: '390 / 600', borderRadius: 14, overflow: 'hidden', border: '1px solid #ECE6DC' }}><MiniCover template={t} content={SAMPLE} guest={SAMPLE_GUEST} className="" style={{ width: '100%', height: '100%' }} /></div>)}
            </div>
            <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 15, color: '#4A5650' }}>Promo mulai <Was k="basic" style={{ color: '#7A847E' }} /> <b style={{ color: '#1F2A24', fontSize: 20 }}>Rp{idr(PRICES.basic.now)}</b></span>
              <a href="#tema" className="lift" style={{ textDecoration: 'none', color: '#2F4A3A', fontWeight: 700, padding: '13px 22px', borderRadius: 999, border: '1.5px solid #C9D3CB' }}>Lihat tema</a>
            </div>
          </div>

          <div className="lift" style={{ padding: 32, borderRadius: 28, background: '#2F4A3A', color: '#FFFFFF', display: 'flex', flexDirection: 'column', gap: 16, position: 'relative', overflow: 'hidden' }}>
            <div aria-hidden="true" style={{ position: 'absolute', width: 320, height: 320, borderRadius: '50%', border: '1px dashed #4C6B58', right: -120, top: -120, animation: 'spin 50s linear infinite' }} />
            <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: '0.08em', color: '#D9B77E' }}>PILIHAN 2 · BARU</span>
            <h3 style={{ margin: 0, fontSize: 26, fontFamily: serif }}>Bawa desain sendiri, kami onlinekan</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, position: 'relative' }}>
              <div style={{ padding: 16, borderRadius: 18, background: 'rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <MiniPlayer />
                <b>Video undangan</b>
                <span style={{ fontSize: 14, color: '#D5DFD7', lineHeight: 1.5 }}>MP4/MOV, dengan tombol putar &amp; jeda. Dikompres otomatis agar ringan di HP tamu.</span>
              </div>
              <div style={{ padding: 16, borderRadius: 18, background: 'rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <MiniCode />
                <b>Halaman HTML</b>
                <span style={{ fontSize: 14, color: '#D5DFD7', lineHeight: 1.5 }}>File .html atau .zip. Animasi &amp; musikmu tetap jalan, dicek tim kami sebelum tayang.</span>
              </div>
            </div>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 15 }}>
              {['Tautan ikatan.live dengan nama tiap tamu', 'Tombol RSVP, ucapan & amplop digital', 'Maksimal 3x revisi setelah terbit'].map((x) => <li key={x} style={{ display: 'flex', gap: 10, alignItems: 'center' }}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#D9B77E" strokeWidth="2.4" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>{x}</li>)}
            </ul>
            <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 15, color: '#D5DFD7' }}>Cukup <b style={{ color: '#FFFFFF', fontSize: 26 }}>Rp{idr(CUSTOM_PRICE)}</b></span>
              <Link href={cta} className="lift" style={{ textDecoration: 'none', background: '#D9B77E', color: '#1F2A24', fontWeight: 800, padding: '14px 24px', borderRadius: 999 }}>Onlinekan desain saya</Link>
            </div>
          </div>
        </div>
      </section>

      {/* TEMA */}
      <section id="tema" style={{ background: '#FFFFFF', borderTop: '1px solid #ECE6DC', borderBottom: '1px solid #ECE6DC' }}>
        <div style={{ ...sec, display: 'flex', flexDirection: 'column', gap: 40 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 20 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 620 }}>
              <Eyebrow>Galeri tema</Eyebrow>
              <h2 style={h2}>Klasik, foto editorial, ilustrasi, sampai 3D</h2>
              <p style={{ margin: 0, color: '#4A5650', fontSize: 17, lineHeight: 1.6 }}>Klik tema untuk mencoba versi interaktifnya. Tema bertanda Premium: ilustrasi pasangan, animasi 3D &amp; pixel.</p>
            </div>
            <div role="tablist" aria-label="Filter tema" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, background: '#F4F1EB', padding: 6, borderRadius: 999 }}>
              {([['all', 'Semua'], ...COLLECTIONS.map((x) => [x.key, x.label])] as [typeof filter, string][]).map(([k, l]) => (
                <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)} style={{ border: 0, cursor: 'pointer', fontSize: 14, fontWeight: 700, padding: '10px 18px', minHeight: 44, borderRadius: 999, transition: 'background .2s ease', background: filter === k ? '#2F4A3A' : 'transparent', color: filter === k ? '#FFFFFF' : '#2F4A3A' }}>{l}</button>
              ))}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 20 }}>
            {shown.map((t, i) => (
              <Link key={t.slug} href={`/tema/${t.slug}`} className="tilt" style={{ position: 'relative', display: 'block', borderRadius: 20, overflow: 'hidden', textDecoration: 'none', boxShadow: '0 1px 0 #ECE6DC, 0 10px 24px rgba(31,42,36,0.08)', background: t.thumb.bg, animation: `rise .5s ${i * 0.04}s ease both` }}>
                <MiniCover template={t.slug} content={SAMPLE} guest={SAMPLE_GUEST} style={{ aspectRatio: '390 / 700', position: 'relative', overflow: 'hidden' }} className="mini-cover" />
                {t.tier === 'premium' && (
                  <span style={{ position: 'absolute', top: 12, right: 12, overflow: 'hidden', background: '#D9B77E', color: '#1F2A24', fontSize: 10, fontWeight: 800, letterSpacing: '0.08em', padding: '5px 9px', borderRadius: 999 }}>PREMIUM
                    <span aria-hidden="true" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '40%', background: 'rgba(255,255,255,0.5)', animation: 'shine 2.6s ease-in-out infinite' }} />
                  </span>
                )}
                <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '12px 14px', background: 'rgba(255,255,255,0.94)', color: '#1F2A24', fontSize: 13, fontWeight: 700, display: 'flex', justifyContent: 'space-between' }}>
                  <span>{t.no} · {t.name}</span><span aria-hidden="true">→</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* FITUR */}
      <section style={{ ...sec, display: 'flex', flexDirection: 'column', gap: 40 }}>
        <h2 style={{ ...h2, textAlign: 'center' }}>Semua yang tamu butuhkan, di satu tautan</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 20 }}>
          {[
            ['RSVP online', 'Rekap kehadiran tamu real-time di dashboard, ekspor ke CSV.', '#E6EDE7', '#2F4A3A', <path key="a" d="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" />],
            ['Peta & kalender', 'Tombol arah ke Google Maps dan simpan ke kalender (.ics).', '#E6EDE7', '#2F4A3A', <g key="b"><path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z" /><circle cx="12" cy="9" r="2.5" /></g>],
            ['Amplop digital', 'Nomor rekening & e-wallet, salin sekali ketuk.', '#FBF3E6', '#B07A1E', <g key="c"><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18" /></g>],
            ['Buku ucapan', 'Doa & ucapan tamu langsung di undangan, bisa dimoderasi.', '#FBF3E6', '#B07A1E', <path key="d" d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />],
            ['Nama tamu personal', 'Setiap tamu punya tautan sendiri dengan namanya di sampul.', '#E6EDE7', '#2F4A3A', <g key="e"><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></g>],
            ['Kirim via WhatsApp', 'Satu klik membuka WhatsApp dengan pesan & tautan siap kirim.', '#FBF3E6', '#B07A1E', <path key="f" d="M22 2L11 13M22 2l-7 20-4-9-9-4z" />],
            ['Musik latar', 'Lagu favorit diputar saat tamu membuka undangan.', '#E6EDE7', '#2F4A3A', <g key="g"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></g>],
            ['Privat & aman', 'Undangan privat khusus tamu terdaftar (Premium), data terenkripsi.', '#FBF3E6', '#B07A1E', <g key="h"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></g>],
          ].map(([title, desc, bg, stroke, icon], i) => (
            <div key={i} className="lift" style={{ padding: 26, border: '1px solid #ECE6DC', borderRadius: 20, background: '#FFFFFF', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <span style={{ width: 48, height: 48, borderRadius: 14, background: bg as string, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={stroke as string} strokeWidth="1.8" aria-hidden="true">{icon}</svg>
              </span>
              <b style={{ fontSize: 17 }}>{title as string}</b>
              <span style={{ color: '#4A5650', fontSize: 15, lineHeight: 1.5 }}>{desc as string}</span>
            </div>
          ))}
        </div>
      </section>

      {/* HARGA */}
      <section id="harga" style={{ background: '#1F2A24', color: '#FFFFFF', position: 'relative', overflow: 'hidden' }}>
        <div aria-hidden="true" style={{ position: 'absolute', width: 600, height: 600, borderRadius: '50%', border: '1px solid #3A4A41', right: -200, top: -200, animation: 'spin 60s linear infinite' }} />
        <div aria-hidden="true" style={{ position: 'absolute', width: 400, height: 400, borderRadius: '50%', border: '1px dashed #3A4A41', left: -150, bottom: -150, animation: 'spin 50s linear infinite reverse' }} />
        <div style={{ maxWidth: 1000, margin: '0 auto', padding: '96px 24px', display: 'flex', flexDirection: 'column', gap: 44, position: 'relative' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, textAlign: 'center', alignItems: 'center' }}>
            <Eyebrow color="#D9B77E">Harga</Eyebrow>
            <h2 style={h2}>Sekali bayar, tanpa biaya tersembunyi</h2>
            <p style={{ margin: 0, color: '#C9D3CB', fontSize: 17 }}>Fitur inti sama lengkapnya. Premium menambah revisi tanpa batas dan tema animasi eksklusif.</p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'stretch' }}>
            <PriceCard name="Basic Package" desc="Cocok jika data acara sudah pasti." k="basic" highlight={false} cta={cta}
              badge={<div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px', borderRadius: 14, background: '#FBF3E6', color: '#6B4A12', fontSize: 15, fontWeight: 700 }}>Maksimal 3x revisi setelah terbit</div>}
              items={[[`${THEMES.filter((t) => t.tier === 'classic').length} tema klasik & foto editorial`, true], ['Tema ilustrasi, 3D & pixel animasi (khusus Premium)', false], ['RSVP, peta, buku ucapan, amplop digital', true], ['Nama tamu personal di tautan', true], ['Aktif sampai 3 bulan setelah acara', true]]} />
            <PriceCard name="Premium Package" desc="Bebas ubah sampai hari-H." k="premium" highlight cta={cta}
              badge={<div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px', borderRadius: 14, background: '#E6EDE7', color: '#2F4A3A', fontSize: 15, fontWeight: 700 }}>Revisi tanpa batas</div>}
              items={[['Semua fitur Basic', true], ['Tema eksklusif 3D & pixel animasi', true, true], ['Ubah tanggal, lokasi, foto kapan saja', true], ['Undangan privat khusus tamu terdaftar', true], ['Aktif sampai 3 bulan setelah acara', true]]} />
          </div>
          <a href="#desain-sendiri" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', padding: '20px 24px', borderRadius: 20, border: '1px solid #3A4A41', color: '#FFFFFF', textDecoration: 'none', background: 'rgba(255,255,255,0.04)' }}>
            <span><b style={{ fontSize: 17 }}>Paket Desain Sendiri</b><span style={{ display: 'block', color: '#C9D3CB', fontSize: 14, marginTop: 4 }}>Sudah punya video atau HTML undangan? Kami onlinekan dengan nama tamu, RSVP &amp; ucapan. Maksimal 3x revisi.</span></span>
            <b style={{ fontSize: 26, color: '#D9B77E' }}>Rp{idr(CUSTOM_PRICE)}</b>
          </a>
          <p style={{ margin: 0, textAlign: 'center', color: '#C9D3CB', fontSize: 14 }}>Revisi dihitung setiap kali undangan yang sudah terbit diterbitkan ulang. Edit draf &amp; pratinjau tidak mengurangi kuota. Upgrade Basic → Premium cukup bayar selisih Rp50.000.</p>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" style={{ maxWidth: 800, margin: '0 auto', padding: '96px 24px 64px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h2 style={{ ...h2, textAlign: 'center', marginBottom: 16 }}>Pertanyaan umum</h2>
        {[
          ['Apa yang dihitung sebagai 1 revisi?', 'Satu revisi = satu kali menerbitkan ulang undangan yang sudah aktif. Mengedit draf dan melihat pratinjau tidak mengurangi kuota. Terbit pertama setelah pembayaran juga tidak dihitung.'],
          ['Kuota revisi Basic habis, lalu bagaimana?', 'Anda bisa upgrade ke Premium cukup dengan membayar selisihnya (Rp50.000), dan revisi langsung tanpa batas.'],
          ['Apa bedanya tema Premium?', 'Tema Premium punya animasi 3D dan pixel, termasuk Journey Map yang bisa dimainkan tamu. Paket Basic tetap bisa mencoba pratinjaunya (dengan watermark).'],
          ['Berapa lama undangan aktif?', 'Undangan tetap bisa dibuka sampai 3 bulan setelah tanggal acara. Setelah itu data dihapus otomatis sesuai kebijakan privasi.'],
          ['Saya sudah punya desain undangan sendiri, bisa dipakai?', `Bisa! Pilih "Desain sendiri" lalu unggah video (MP4/MOV, maks. 90 MB) atau halaman HTML (.html/.zip, maks. 20 MB). Video kami kompres otomatis dan tampil dengan tombol putar & jeda; HTML kami periksa dulu sebelum tayang. Tamu tetap mendapat nama personal, RSVP, ucapan & amplop digital. Paket Desain Sendiri Rp${idr(CUSTOM_PRICE)}.`],
          ['Bagaimana tamu mendapat nama personal?', 'Tambahkan daftar tamu (manual atau impor CSV). Setiap tamu mendapat tautan unik, tinggal klik "Kirim via WhatsApp".'],
        ].map(([q, a], i) => (
          <div key={i} style={{ border: '1px solid #ECE6DC', borderRadius: 18, background: '#FFFFFF' }}>
            <button onClick={() => setFaq(faq === i ? -1 : i)} aria-expanded={faq === i} style={{ width: '100%', textAlign: 'left', background: 'none', border: 0, padding: '22px 24px', fontWeight: 700, fontSize: 16, color: '#1F2A24', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, cursor: 'pointer' }}>
              {q}<span aria-hidden="true" style={{ fontSize: 24, color: '#2F4A3A', transition: 'transform .3s ease', transform: `rotate(${faq === i ? 45 : 0}deg)` }}>+</span>
            </button>
            {faq === i && <p style={{ margin: 0, padding: '0 24px 22px', color: '#4A5650', lineHeight: 1.6, animation: 'rise .35s ease both' }}>{a}</p>}
          </div>
        ))}
      </section>

      {/* CTA */}
      <section style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px 96px' }}>
        <div style={{ position: 'relative', overflow: 'hidden', borderRadius: 32, background: '#2F4A3A', color: '#FFFFFF', padding: '64px 32px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 20 }}>
          <Petals n={6} />
          <h2 style={{ ...h2, position: 'relative' }}>Hari bahagiamu tinggal selangkah lagi</h2>
          <p style={{ margin: 0, color: '#D5DFD7', fontSize: 17, position: 'relative' }}>Coba gratis dulu, bayar saat siap disebar.</p>
          <Link href={cta} className="lift" style={{ position: 'relative', overflow: 'hidden', textDecoration: 'none', background: '#D9B77E', color: '#1F2A24', fontWeight: 800, fontSize: 17, padding: '18px 34px', borderRadius: 999 }}>
            Buat undangan sekarang<span aria-hidden="true" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '40%', background: 'rgba(255,255,255,0.4)', animation: 'shine 3s ease-in-out infinite' }} />
          </Link>
        </div>
      </section>

      <footer style={{ borderTop: '1px solid #ECE6DC', padding: 32, display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'center', color: '#4A5650', fontSize: 14 }}>
        <span>© 2026 ikatan.live · Undangan pernikahan digital</span>
        <Link href="/privasi">Kebijakan privasi</Link>
        <Link href="/syarat">Syarat layanan</Link>
      </footer>
    </div>
  )
}

function PriceCard({ name, desc, k, items, highlight, badge, cta }: { name: string; desc: string; k: keyof typeof PRICES; items: (string | boolean)[][]; highlight: boolean; badge: React.ReactNode; cta: string }) {
  return (
    <div className="lift" style={{ flex: '1 1 340px', minWidth: 0, background: '#FFFFFF', color: '#1F2A24', borderRadius: 28, padding: 36, display: 'flex', flexDirection: 'column', gap: 20, position: 'relative', boxShadow: highlight ? '0 0 0 4px #D9B77E' : undefined, animation: highlight ? 'floaty 6s ease-in-out infinite' : undefined }}>
      {highlight && <span style={{ position: 'absolute', top: -15, right: 28, overflow: 'hidden', background: '#D9B77E', color: '#1F2A24', fontSize: 12, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', padding: '7px 14px', borderRadius: 999 }}>Paling diminati<span aria-hidden="true" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '40%', background: 'rgba(255,255,255,0.5)', animation: 'shine 2.6s ease-in-out infinite' }} /></span>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={{ fontWeight: 800, fontSize: 20 }}>{name}</span><span style={{ color: '#4A5650', fontSize: 15 }}>{desc}</span></div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 18 }}><Was k={k} /><span style={{ background: '#C8463B', color: '#fff', fontSize: 12, fontWeight: 800, letterSpacing: '0.04em', padding: '4px 10px', borderRadius: 999 }}>PROMO −{pct(k)}%</span></div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}><span style={{ fontSize: 20, fontWeight: 700 }}>Rp</span><span style={{ fontSize: 60, fontWeight: 800, letterSpacing: '-0.03em' }}>{idr(PRICES[k].now)}</span><span style={{ color: '#4A5650' }}>/ undangan</span></div>
      </div>
      {badge}
      <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 12, fontSize: 15 }}>
        {items.map(([t, ok, star]) => (
          <li key={t as string} style={{ display: 'flex', gap: 10, color: ok ? (star ? '#6B4A12' : undefined) : '#6B6F6C', fontWeight: star ? 800 : undefined }}>
            {ok ? check : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6B6F6C" strokeWidth="2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>}{t}
          </li>
        ))}
      </ul>
      <Link href={cta} className={'btn ' + (highlight ? 'btn-primary' : 'btn-ghost')} style={{ marginTop: 'auto', padding: 16 }}>Pilih {name.split(' ')[0]}</Link>
    </div>
  )
}
