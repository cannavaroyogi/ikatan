'use client'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useRef, useState } from 'react'
import { Logo } from '@/components/ui/Logo'
import { MiniCover } from '@/components/invitation/MiniCover'
import { api, ApiError, errMsg } from '@/lib/api'
import { SAMPLE, SAMPLE_GUEST } from '@/lib/sample'
import type { Me } from '@/lib/types'

function LoginInner() {
  const router = useRouter()
  const sp = useSearchParams()
  const [me, setMe] = useState<Me | null>(null)
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [terms, setTerms] = useState(false)
  const [digits, setDigits] = useState(['', '', '', '', '', ''])
  const [err, setErr] = useState(sp.get('error') === 'google' ? 'Login Google gagal, coba lagi atau pakai email.' : '')
  const [busy, setBusy] = useState(false)
  const [devCode, setDevCode] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const refs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    api<Me>('/v1/auth/me').then((m) => { setMe(m); if (m.user) router.replace('/dashboard') }).catch(() => {})
  }, [router])
  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown(cooldown - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const request = async (e?: React.FormEvent) => {
    e?.preventDefault()
    setErr('')
    if (!terms) { setErr('Centang persetujuan syarat layanan & kebijakan privasi.'); return }
    setBusy(true)
    try {
      const r = await api<{ dev_code?: string }>('/v1/auth/otp/request', { method: 'POST', body: { email, accept_terms: terms } })
      setDevCode(r.dev_code || '')
      setStep('code')
      setDigits(['', '', '', '', '', ''])
      setCooldown(30)
      setTimeout(() => refs.current[0]?.focus(), 50)
    } catch (e) {
      setErr(e instanceof ApiError && e.fields?.email ? e.fields.email : errMsg(e))
    } finally { setBusy(false) }
  }

  const verify = async (code: string) => {
    setErr('')
    setBusy(true)
    try {
      await api('/v1/auth/otp/verify', { method: 'POST', body: { email, code } })
      router.replace(sp.get('next')?.startsWith('/') && !sp.get('next')?.startsWith('//') ? sp.get('next')! : '/dashboard')
    } catch (e) {
      setErr(errMsg(e))
      setDigits(['', '', '', '', '', ''])
      refs.current[0]?.focus()
    } finally { setBusy(false) }
  }

  const setDigit = (i: number, v: string) => {
    const clean = v.replace(/\D/g, '')
    if (clean.length > 1) { // paste
      const arr = clean.slice(0, 6).split('')
      const next = [...digits]
      arr.forEach((d, k) => { if (i + k < 6) next[i + k] = d })
      setDigits(next)
      refs.current[Math.min(5, i + arr.length)]?.focus()
      if (next.every(Boolean)) verify(next.join(''))
      return
    }
    const next = [...digits]
    next[i] = clean
    setDigits(next)
    if (clean && i < 5) refs.current[i + 1]?.focus()
    if (next.every(Boolean)) verify(next.join(''))
  }

  return (
    <div style={{ minHeight: '100dvh', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', background: 'var(--cream)' }} className="auth-grid">
      <main style={{ display: 'flex', flexDirection: 'column', padding: '28px 24px', gap: 24 }}>
        <Logo />
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: '100%', maxWidth: 400, display: 'flex', flexDirection: 'column', gap: 20 }} className="rise">
            {step === 'email' ? (
              <>
                <div>
                  <h1 style={{ fontFamily: 'var(--serif)', fontSize: 44, lineHeight: 1.05, margin: '0 0 8px' }}>Masuk atau daftar</h1>
                  <p className="muted" style={{ margin: 0, lineHeight: 1.6 }}>Kami kirim kode 6 digit ke email Anda. Tanpa kata sandi.</p>
                </div>
                {me?.google_enabled && (
                  <>
                    <a href="/v1/auth/google/start" className="btn btn-ghost btn-block" style={{ minHeight: 50 }}>
                      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
                      Lanjut dengan Google
                    </a>
                    <div className="row tiny muted" style={{ justifyContent: 'center' }}><span style={{ flex: 1, height: 1, background: 'var(--line-2)' }} />atau<span style={{ flex: 1, height: 1, background: 'var(--line-2)' }} /></div>
                  </>
                )}
                <form onSubmit={request} className="stack" noValidate>
                  <label className={'field' + (err ? ' err' : '')}>Email
                    <input type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" style={{ minHeight: 50 }} />
                  </label>
                  <label className="check">
                    <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
                    <span>Saya setuju dengan <Link href="/syarat" target="_blank">syarat layanan</Link> dan <Link href="/privasi" target="_blank">kebijakan privasi</Link> (UU PDP).</span>
                  </label>
                  {err && <p role="alert" style={{ margin: 0, color: 'var(--danger)', fontSize: 14 }}>{err}</p>}
                  <button className="btn btn-primary btn-block" disabled={busy || !email} style={{ minHeight: 52 }}>{busy ? <span className="spinner" /> : null}Kirim kode</button>
                </form>
              </>
            ) : (
              <>
                <button onClick={() => { setStep('email'); setErr('') }} className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }}>← Ganti email</button>
                <div>
                  <h1 style={{ fontFamily: 'var(--serif)', fontSize: 40, lineHeight: 1.05, margin: '0 0 8px' }}>Cek email Anda</h1>
                  <p className="muted" style={{ margin: 0, lineHeight: 1.6 }}>Masukkan 6 digit kode yang kami kirim ke <b style={{ color: 'var(--ink)' }}>{email}</b>. Berlaku 5 menit.</p>
                </div>
                {devCode && (
                  <div className="pill pill-gold" style={{ alignSelf: 'flex-start', padding: '8px 12px', fontSize: 13 }}>
                    Mode development · kode: <b style={{ letterSpacing: '0.2em' }}>{devCode}</b>
                    <button className="btn btn-sm" style={{ minHeight: 28, padding: '2px 10px', background: '#fff' }} onClick={() => setDigit(0, devCode)}>Isi otomatis</button>
                  </div>
                )}
                <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                  <legend className="sr-only">Kode OTP</legend>
                  <div className="otp">
                    {digits.map((d, i) => (
                      <input key={i} ref={(el) => { refs.current[i] = el }} value={d} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={6} aria-label={`Digit ${i + 1}`}
                        onChange={(e) => setDigit(i, e.target.value)} disabled={busy}
                        onKeyDown={(e) => { if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus() }} />
                    ))}
                  </div>
                </fieldset>
                {busy && <p className="muted small" style={{ margin: 0, textAlign: 'center' }}><span className="spinner" /> Memverifikasi…</p>}
                {err && <p role="alert" style={{ margin: 0, color: 'var(--danger)', fontSize: 14, textAlign: 'center' }}>{err}</p>}
                <button className="btn btn-ghost" disabled={cooldown > 0 || busy} onClick={() => request()}>{cooldown > 0 ? `Kirim ulang dalam ${cooldown} dtk` : 'Kirim ulang kode'}</button>
              </>
            )}
          </div>
        </div>
      </main>
      <aside className="auth-art" style={{ background: '#2F4A3A', position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
        <div aria-hidden="true" style={{ position: 'absolute', width: 520, height: 520, borderRadius: '50%', border: '1px dashed rgba(255,255,255,.25)', animation: 'spin 50s linear infinite' }} />
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24, color: '#fff', textAlign: 'center' }}>
          <div style={{ width: 260, height: 500, borderRadius: 40, background: '#1F2A24', padding: 10, boxShadow: '0 30px 60px rgba(0,0,0,.35)', animation: 'floaty 5s ease-in-out infinite' }}>
            <MiniCover template="blush" content={SAMPLE} guest={SAMPLE_GUEST} className="" style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 31, overflow: 'hidden' }} />
          </div>
          <p style={{ fontFamily: 'var(--serif)', fontSize: 28, margin: 0, maxWidth: 360, lineHeight: 1.2 }}>Pilih dari 30 tema, isi data, lalu sebar ke WhatsApp tamu.</p>
        </div>
      </aside>
    </div>
  )
}

export default function LoginPage() {
  return <Suspense><LoginInner /></Suspense>
}
