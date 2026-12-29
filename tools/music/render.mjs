// Renders the built-in background-music library from scratch (pure synthesis, no samples).
// All compositions are either original or public domain (Pachelbel, Canon in D).
// Usage: npm run build  → writes ../../web/public/music/*.mp3 (+ spectrogram PNGs to ./out for checking)
import fs from 'node:fs'
import zlib from 'node:zlib'
import { Mp3Encoder } from '@breezystack/lamejs'

const SR = 44100
const TAU = Math.PI * 2
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12)
const OUT = new URL('../../web/public/music/', import.meta.url).pathname
const DBG = new URL('./out/', import.meta.url).pathname

function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

// ---------- notation ----------
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
function nm(s) { const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); if (!m) throw new Error('bad note ' + s); return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) }
/** "r:1 C5:.5 D5:.5" → [{m|null, b}] */
function seq(str) { return str.trim().split(/\s+/).map((tok) => { const [n, b] = tok.split(':'); return { m: n === 'r' ? null : nm(n), b: parseFloat(b) } }) }

// ---------- dsp helpers ----------
function biquad(type, f, q) {
  const w = (TAU * f) / SR, cs = Math.cos(w), sn = Math.sin(w), al = sn / (2 * q)
  let b0, b1, b2
  const a0 = 1 + al, a1 = -2 * cs, a2 = 1 - al
  if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = (1 - cs) / 2 }
  else if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = (1 + cs) / 2 }
  else { b0 = al; b1 = 0; b2 = -al }
  const c0 = b0 / a0, c1 = b1 / a0, c2 = b2 / a0, d1 = a1 / a0, d2 = a2 / a0
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  return (x) => { const y = c0 * x + c1 * x1 + c2 * x2 - d1 * y1 - d2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y }
}
const polyblep = (t, dt) => (t < dt ? ((t /= dt), t + t - t * t - 1) : t > 1 - dt ? ((t = (t - 1) / dt), t * t + t + t + 1) : 0)
function saw(R) { let p = R(); return (f) => { const dt = f / SR; p += dt; if (p >= 1) p -= 1; return 2 * p - 1 - polyblep(p, dt) } }

/** Sum of decaying sinusoids via complex rotation (cheap, stable for a few seconds). */
function addPartial(buf, f, amp, decay, dur, rel, phase = 0) {
  const w = (TAU * f) / SR, c = Math.cos(w), s = Math.sin(w), dk = Math.exp(-decay / SR), rk = Math.exp(-1 / (rel * SR))
  let re = Math.cos(phase), im = Math.sin(phase), e = amp
  const nOn = Math.floor(dur * SR)
  for (let i = 0; i < buf.length; i++) {
    buf[i] += im * e
    const r2 = re * c - im * s; im = re * s + im * c; re = r2
    e *= i < nOn ? dk : dk * rk
    if (e < 1e-6) break
  }
}

// ---------- instruments ----------
function rhodes(m, dur, vel) {
  const f = mtof(m), n = Math.ceil((dur + 0.9) * SR), b = new Float32Array(n), dec = 0.55 + f / 900
  for (let i = 0; i < n; i++) {
    const t = i / SR
    let env = Math.exp(-t * dec) * Math.min(1, t / 0.003)
    if (t > dur) env *= Math.exp(-(t - dur) / 0.14)
    const I = vel * (1.5 * Math.exp(-t * 5) + 0.3)
    let y = Math.sin(TAU * f * t + I * Math.sin(TAU * f * t))
    y += 0.1 * vel * Math.exp(-t * 22) * Math.sin(TAU * f * 7 * t)
    b[i] = y * env * vel
  }
  return b
}

function piano(m, dur, vel) {
  const f = mtof(m), n = Math.ceil((dur + 1.6) * SR), b = new Float32Array(n), B = 0.00035
  const np = Math.min(16, Math.floor(9000 / f))
  for (let k = 1; k <= np; k++) {
    const fk = f * k * Math.sqrt(1 + B * k * k)
    const amp = (Math.pow(vel, 1 + k * 0.1) / Math.pow(k, 1.15)) * (k === 1 ? 1 : 0.85)
    const d = (0.3 + f / 1500) * (1 + 0.45 * (k - 1))
    addPartial(b, fk, amp * 0.6, d, dur, 0.09, k)
    addPartial(b, fk * 1.0005, amp * 0.4, d * 1.1, dur, 0.09, k * 2)
  }
  const a = Math.floor(SR * 0.003)
  for (let i = 0; i < a; i++) b[i] *= i / a
  return b
}

function bass(m, dur, vel) {
  const f = mtof(m), n = Math.ceil((dur + 0.4) * SR), b = new Float32Array(n)
  let ph = 0
  for (let i = 0; i < n; i++) {
    const t = i / SR
    const ff = f * Math.pow(2, (-18 / 1200) * Math.max(0, 1 - t / 0.05))
    ph += (TAU * ff) / SR
    let env = Math.min(1, t / 0.01) * Math.exp(-t * 0.9)
    if (t > dur) env *= Math.exp(-(t - dur) / 0.07)
    b[i] = (Math.sin(ph) + 0.35 * Math.sin(2 * ph) + 0.12 * Math.sin(3 * ph)) * env * vel
  }
  return b
}

function pad(ms, dur, vel, R, cutoff = 1600) {
  const n = Math.ceil((dur + 1.6) * SR), b = new Float32Array(n)
  for (const m of ms) for (const det of [-7, 0, 6]) {
    const o = saw(R), f = mtof(m) * Math.pow(2, det / 1200)
    for (let i = 0; i < n; i++) b[i] += o(f)
  }
  const l1 = biquad('lp', cutoff, 0.7), l2 = biquad('lp', cutoff, 0.7)
  for (let i = 0; i < n; i++) {
    const t = i / SR
    let env = Math.min(1, t / 0.9)
    if (t > dur) env *= Math.exp(-(t - dur) / 0.5)
    b[i] = l2(l1(b[i])) * env * vel
  }
  return b
}

/** Continuous legato line (frequency + amplitude curves) shared by sax and strings. */
function line(notes, { attack = 0.05, vibRate = 5.2, vibDepth = 0.0045, vibDelay = 0.25, glide = 0.05, scoop = 0.4 }) {
  const last = notes[notes.length - 1], n = Math.ceil((last.t + last.d + 0.8) * SR)
  const fr = new Float32Array(n), am = new Float32Array(n)
  for (let k = 0; k < notes.length; k++) {
    const p = notes[k], prev = notes[k - 1], next = notes[k + 1]
    const legPrev = prev && p.t - (prev.t + prev.d) < 0.005, legNext = next && next.t - (p.t + p.d) < 0.005
    const s0 = Math.round(p.t * SR), s1 = Math.round((p.t + p.d) * SR), rel = legNext ? 0 : Math.round(0.12 * SR)
    const f = mtof(p.m)
    for (let j = s0; j < Math.min(n, s1 + rel); j++) {
      const t = (j - s0) / SR
      let ff = f
      if (legPrev && t < glide) { const pf = mtof(prev.m); ff = pf * Math.pow(f / pf, t / glide) }
      else if (!legPrev && t < 0.04) ff = f * Math.pow(2, (-scoop / 12) * (1 - t / 0.04))
      ff *= 1 + Math.min(1, Math.max(0, (t - vibDelay) / 0.4)) * vibDepth * Math.sin(TAU * vibRate * t)
      fr[j] = ff
      let a = legPrev ? 1 : Math.min(1, t / attack)
      a *= p.v
      if (p.d > 0.9) a *= 0.82 + 0.25 * Math.sin(Math.PI * Math.min(1, t / p.d))
      if (j >= s1) a *= Math.max(0, 1 - (j - s1) / rel)
      am[j] = Math.max(am[j], a)
    }
  }
  // smooth amplitude (5 ms) to avoid clicks; hold last frequency through gaps
  let s = 0, lf = 440
  const k = Math.exp(-1 / (0.005 * SR))
  for (let j = 0; j < n; j++) { s = am[j] + (s - am[j]) * k; am[j] = s; if (fr[j] > 0) lf = fr[j]; else fr[j] = lf }
  return { fr, am, n }
}

function sax(notes, R) {
  const { fr, am, n } = line(notes, { attack: 0.06 })
  const b = new Float32Array(n), nb = biquad('bp', 2600, 1.2)
  const g = new Float32Array(32)
  let ph = 0, K = 0
  for (let j = 0; j < n; j++) {
    const f = fr[j], a = am[j]
    ph += (TAU * f) / SR; if (ph > TAU) ph -= TAU
    if (j % 32 === 0) {
      K = Math.min(28, Math.floor(6000 / f))
      const tilt = 2.1 - 0.9 * Math.min(1, a)
      for (let h = 1; h <= K; h++) {
        const fk = f * h
        g[h] = (1 + 2.2 * Math.exp(-(((fk - 1150) / 420) ** 2)) + 1.1 * Math.exp(-(((fk - 2700) / 650) ** 2))) / Math.pow(h, tilt)
      }
    }
    const noise = nb(R() * 2 - 1)
    if (a < 1e-4) { b[j] = 0; continue }
    let y = 0
    for (let h = 1; h <= K; h++) y += g[h] * Math.sin(h * ph)
    b[j] = Math.tanh(1.4 * y * a) * 0.8 + noise * a * 0.25
  }
  return b
}

function strings(notes, R, cutoff = 3200) {
  const { fr, am, n } = line(notes, { attack: 0.18, vibRate: 5.6, vibDepth: 0.004, vibDelay: 0.15, glide: 0.08, scoop: 0 })
  const b = new Float32Array(n), os = [saw(R), saw(R), saw(R)], dets = [Math.pow(2, -6 / 1200), 1, Math.pow(2, 5 / 1200)]
  const l1 = biquad('lp', cutoff, 0.6), l2 = biquad('lp', cutoff, 0.6), h = biquad('hp', 120, 0.7)
  for (let j = 0; j < n; j++) {
    const y = os[0](fr[j] * dets[0]) + os[1](fr[j]) + os[2](fr[j] * dets[2])
    b[j] = h(l2(l1(y))) * am[j]
  }
  return b
}

function kick(vel) {
  const n = Math.floor(0.45 * SR), b = new Float32Array(n)
  let ph = 0
  for (let i = 0; i < n; i++) { const t = i / SR; ph += (TAU * (48 + 70 * Math.exp(-t * 32))) / SR; b[i] = Math.sin(ph) * Math.exp(-t * 8) * vel }
  return b
}
function xstick(vel, R) {
  const n = Math.floor(0.15 * SR), b = new Float32Array(n), bp = biquad('bp', 1900, 2.5)
  for (let i = 0; i < n; i++) { const t = i / SR; b[i] = (bp(R() * 2 - 1) * 2.2 * Math.exp(-t * 55) + 0.5 * Math.sin(TAU * 430 * t) * Math.exp(-t * 45)) * vel }
  return b
}
function hat(vel, R) {
  const n = Math.floor(0.12 * SR), b = new Float32Array(n), hp = biquad('hp', 7500, 0.7)
  for (let i = 0; i < n; i++) { const t = i / SR; b[i] = hp(R() * 2 - 1) * Math.exp(-t * 48) * vel }
  return b
}

// ---------- mixing ----------
class Stem {
  constructor(sec, send) { const n = Math.ceil(sec * SR); this.L = new Float32Array(n); this.R = new Float32Array(n); this.send = send }
  add(buf, t0, gain = 1, pan = 0, panFn = null) {
    const s0 = Math.round(t0 * SR)
    for (let i = 0; i < buf.length; i++) {
      const j = s0 + i; if (j < 0 || j >= this.L.length) continue
      const p = panFn ? panFn(j / SR) : pan, a = ((p + 1) * Math.PI) / 4, v = buf[i] * gain
      this.L[j] += v * Math.cos(a); this.R[j] += v * Math.sin(a)
    }
  }
}
const db = (x) => Math.pow(10, x / 20)
function activeRms(L, R) { let s = 0, c = 0; for (let i = 0; i < L.length; i++) { const v = (Math.abs(L[i]) + Math.abs(R[i])) / 2; if (v > 1e-4) { s += L[i] * L[i] + R[i] * R[i]; c += 2 } } return c ? Math.sqrt(s / c) : 0 }

function freeverb(inp, room, damp) {
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], aps = [556, 441, 341, 225]
  const mk = (sp) => {
    const cs = combs.map((l) => ({ b: new Float32Array(l + sp), i: 0, fs: 0 })), as = aps.map((l) => ({ b: new Float32Array(l + sp), i: 0 }))
    return (x) => {
      let o = 0
      for (const c of cs) { const y = c.b[c.i]; c.fs = y * (1 - damp) + c.fs * damp; c.b[c.i] = x + c.fs * room; c.i = (c.i + 1) % c.b.length; o += y }
      for (const a of as) { const bo = a.b[a.i]; const y = -o + bo; a.b[a.i] = o + bo * 0.5; a.i = (a.i + 1) % a.b.length; o = y }
      return o
    }
  }
  const l = mk(0), r = mk(23), L = new Float32Array(inp.length), R = new Float32Array(inp.length)
  const pre = biquad('hp', 250, 0.7)
  for (let i = 0; i < inp.length; i++) { const x = pre(inp[i]) * 0.015; L[i] = l(x); R[i] = r(x) }
  return { L, R }
}

/** Balance stems to target RMS levels, add reverb, limit, normalise. */
function master(stems, { room = 0.84, damp = 0.25, wetDb = -24, targetDb = -18, sec }) {
  const n = Math.ceil(sec * SR), L = new Float32Array(n), R = new Float32Array(n), send = new Float32Array(n)
  const report = {}
  for (const [name, st] of Object.entries(stems)) {
    const r = activeRms(st.L, st.R); if (!r) continue
    const g = db(st.target) / r
    report[name] = (20 * Math.log10(r * g)).toFixed(1)
    for (let i = 0; i < n; i++) { L[i] += st.L[i] * g; R[i] += st.R[i] * g; send[i] += (st.L[i] + st.R[i]) * 0.5 * g * st.send }
  }
  const wet = freeverb(send, room, damp), wr = activeRms(wet.L, wet.R), wg = wr ? db(wetDb) / wr : 0
  for (let i = 0; i < n; i++) { L[i] += wet.L[i] * wg; R[i] += wet.R[i] * wg }
  // loudness, then a simple peak limiter (instant attack, 80 ms release)
  const cur = activeRms(L, R), pre = db(targetDb) / cur
  let gr = 1
  const relK = Math.exp(-1 / (0.08 * SR)), thr = db(-1.5)
  for (let i = 0; i < n; i++) {
    const pk = Math.max(Math.abs(L[i]), Math.abs(R[i])) * pre
    const want = pk > thr ? thr / pk : 1
    gr = want < gr ? want : want + (gr - want) * relK
    L[i] *= pre * gr; R[i] *= pre * gr
  }
  // fades
  const fi = Math.floor(0.25 * SR), fo = Math.floor(2.5 * SR)
  for (let i = 0; i < fi; i++) { L[i] *= i / fi; R[i] *= i / fi }
  for (let i = 0; i < fo; i++) { const k = n - 1 - i, g = i / fo; L[k] *= g; R[k] *= g }
  let peak = 0
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]))
  report.peak = (20 * Math.log10(peak)).toFixed(2); report.rms = (20 * Math.log10(activeRms(L, R))).toFixed(1)
  return { L, R, report }
}

function encode(L, R, file) {
  const enc = new Mp3Encoder(2, SR, 128), chunks = [], B = 1152
  const toI16 = (x) => { const a = new Int16Array(x.length); for (let i = 0; i < x.length; i++) a[i] = Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))); return a }
  const l = toI16(L), r = toI16(R)
  for (let i = 0; i < l.length; i += B) { const c = enc.encodeBuffer(l.subarray(i, i + B), r.subarray(i, i + B)); if (c.length) chunks.push(Buffer.from(c)) }
  const e = enc.flush(); if (e.length) chunks.push(Buffer.from(e))
  fs.writeFileSync(file, Buffer.concat(chunks))
}

// spectrogram PNG (log-frequency) for a visual sanity check
function spectrogram(L, R, file) {
  const N = 4096, W = 900, H = 320, hop = Math.max(1, Math.floor((L.length - N) / W))
  const img = Buffer.alloc((W * 3 + 1) * H)
  const re = new Float64Array(N), im = new Float64Array(N)
  const fmin = 40, fmax = 10000
  for (let x = 0; x < W; x++) {
    const s = x * hop
    for (let i = 0; i < N; i++) { const w = 0.5 - 0.5 * Math.cos((TAU * i) / N); re[i] = ((L[s + i] || 0) + (R[s + i] || 0)) * 0.5 * w; im[i] = 0 }
    fft(re, im)
    for (let y = 0; y < H; y++) {
      const f = fmin * Math.pow(fmax / fmin, 1 - y / H), k = Math.round((f * N) / SR)
      const mag = Math.hypot(re[k], im[k]), v = Math.max(0, Math.min(255, (20 * Math.log10(mag + 1e-9) + 50) * 3.2))
      const o = y * (W * 3 + 1) + 1 + x * 3
      img[o] = v; img[o + 1] = v * 0.8; img[o + 2] = 255 - v * 0.6
    }
  }
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0 }
  const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]) }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 2
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(img)), chunk('IEND', Buffer.alloc(0))]))
}
function fft(re, im) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]] } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -TAU / len, wr = Math.cos(a), wi = Math.sin(a)
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0
      for (let j = 0; j < len / 2; j++) {
        const ur = re[i + j], ui = im[i + j], vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr
        re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t
      }
    }
  }
}

/** Phrase from bar-wise melody strings → timed notes with articulation. */
function phrase(bars, t0, beat, R, { base = 0.8, tongue = 0.45 } = {}) {
  const out = []
  let pos = 0, prevRest = true
  for (const bar of bars) for (const nt of seq(bar)) {
    if (nt.m !== null) {
      const onBeat = Math.abs(pos - Math.round(pos)) < 1e-6
      const tongued = prevRest || (onBeat && R() < tongue)
      if (tongued && out.length && !prevRest) out[out.length - 1].d -= 0.035
      out.push({ t: t0 + pos * beat, d: nt.b * beat, m: nt.m, v: base * (nt.b >= 1 ? 1 : 0.88) * (0.95 + 0.1 * R()) })
      prevRest = false
    } else prevRest = true
    pos += nt.b
  }
  return out
}

// =====================================================================
// 1) "Senja Berdua" — original smooth-jazz ballad (F major, 72 BPM)
// =====================================================================
function senjaBerdua() {
  const R = rng(7), bpm = 72, beat = 60 / bpm, bar = 4 * beat
  const CH = {
    Fmaj9: { b: 41, v: [57, 60, 64, 67] }, Am7: { b: 45, v: [55, 59, 60, 64] }, D7b9: { b: 38, v: [54, 60, 63, 69] },
    Gm9: { b: 43, v: [58, 62, 65, 69] }, C13sus: { b: 36, v: [58, 62, 65, 69] }, C7b9: { b: 36, v: [58, 61, 64, 67] },
    Dm9: { b: 38, v: [60, 64, 65, 69] }, G13: { b: 43, v: [53, 59, 64, 69] }, C13: { b: 36, v: [58, 62, 64, 69] },
    Bbmaj9: { b: 46, v: [57, 60, 62, 65] }, Bbm9: { b: 46, v: [56, 60, 61, 65] }, Eb13: { b: 39, v: [55, 60, 61, 65] },
    C7sus: { b: 36, v: [58, 62, 65, 67] },
  }
  const intro = [[['Fmaj9', 4]], [['Bbmaj9', 4]], [['Gm9', 4]], [['C13sus', 2], ['C7b9', 2]]]
  const A = [[['Fmaj9', 4]], [['Am7', 2], ['D7b9', 2]], [['Gm9', 4]], [['C13sus', 2], ['C7b9', 2]], [['Fmaj9', 2], ['Am7', 2]], [['Dm9', 2], ['G13', 2]], [['Gm9', 2], ['C13', 2]], [['Fmaj9', 4]]]
  const B = [[['Bbmaj9', 4]], [['Bbm9', 2], ['Eb13', 2]], [['Am7', 4]], [['D7b9', 4]], [['Gm9', 4]], [['C7sus', 4]], [['Am7', 2], ['Dm9', 2]], [['Gm9', 2], ['C7b9', 2]]]
  const outro = [[['Bbmaj9', 4]], [['Gm9', 2], ['C13', 2]], [['Fmaj9', 4]], [['Fmaj9', 4]]]
  const form = [...intro, ...A, ...A, ...B, ...A, ...outro]
  const melA1 = ['r:1 C5:.5 D5:.5 E5:1.5 C5:.5', 'A4:1.5 G4:.5 F#4:1 A4:1', 'Bb4:1.5 A4:.5 G4:.5 F4:.5 D5:1', 'C5:3 r:1',
    'r:.5 A4:.5 C5:.5 E5:.5 G5:1.5 F5:.5', 'E5:1 D5:1 C5:.5 A4:.5 B4:1', 'Bb4:1 D5:.5 F5:.5 E5:1.5 D5:.5', 'A4:3 r:1']
  const melA2 = ['r:1 C5:.5 D5:.5 E5:.5 G5:.5 A5:1', 'G5:1.5 E5:.5 Eb5:1 C5:1', 'D5:1.5 Bb4:.5 A4:.5 G4:.5 F4:1', 'E4:2 G4:.5 Bb4:.5 Db5:1',
    'C5:1.5 A4:.5 C5:.5 E5:.5 A5:1', 'G5:1 F5:.5 E5:.5 D5:1 B4:1', 'D5:1 C5:.5 Bb4:.5 A4:.5 G4:.5 E4:1', 'F4:3 r:1']
  const melB = ['D5:1.5 C5:.5 A4:1 F4:1', 'Ab4:1.5 G4:.5 F4:1 Db5:1', 'C5:2 E5:1 G5:1', 'F#5:2 Eb5:1 C5:1',
    'D5:1.5 F5:.5 A5:2', 'G5:1 F5:.5 D5:.5 C5:2', 'E5:1 C5:1 F5:1 E5:.5 D5:.5', 'D5:2 r:.5 Bb4:.5 Db5:1']
  const melEnd = [...melA2.slice(0, 7), 'F5:4']
  const sec = form.length * bar + 4
  const st = {
    sax: Object.assign(new Stem(sec, 0.35), { target: -17 }), rhodes: Object.assign(new Stem(sec, 0.25), { target: -21 }),
    bass: Object.assign(new Stem(sec, 0.02), { target: -20 }), drums: Object.assign(new Stem(sec, 0.08), { target: -26 }),
    pad: Object.assign(new Stem(sec, 0.5), { target: -29 }),
  }
  const iA = intro.length, iA2 = iA + 8, iB = iA2 + 8, iA3 = iB + 8, iOut = iA3 + 8
  const lead = [...phrase(melA1, iA * bar, beat, R), ...phrase(melA2, iA2 * bar, beat, R), ...phrase(melB, iB * bar, beat, R, { base: 0.85 }), ...phrase(melEnd, iA3 * bar, beat, R, { base: 0.88 })]
  st.sax.add(sax(lead, R), 0, 1, -0.1)
  const tremolo = (t) => 0.35 * Math.sin(TAU * 2.4 * t)
  form.forEach((spans, bi) => {
    let b0 = 0
    spans.forEach(([name, len], si) => {
      const c = CH[name], t = bi * bar + b0 * beat
      const next = spans[si + 1] ? CH[spans[si + 1][0]] : form[bi + 1] ? CH[form[bi + 1][0][0]] : c
      const hits = len === 4 ? [[0, 2.4, 0.62], [2.5, 1.3, 0.45]] : [[0, 1.8, 0.58]]
      for (const [o, d, v] of hits) c.v.forEach((m, k) => st.rhodes.add(rhodes(m, d * beat, v * (0.92 + 0.12 * R())), t + o * beat + k * 0.012 + R() * 0.008, 1, 0, tremolo))
      if (bi >= iA && bi < iOut + 3) {
        const root = c.b, fifth = root + 7 > 48 ? root - 5 : root + 7
        if (len === 4) {
          st.bass.add(bass(root, 1.8 * beat, 0.9), t)
          st.bass.add(bass(fifth, 0.9 * beat, 0.75), t + 2 * beat)
          const ap = next.b + (next.b > root ? -1 : 1)
          st.bass.add(bass(ap, 0.9 * beat, 0.7), t + 3 * beat)
        } else st.bass.add(bass(root, 1.8 * beat, 0.88), t)
      }
      if ((bi >= iB && bi < iOut) || bi >= iOut) st.pad.add(pad(c.v.map((m) => m + 12), len * beat * 0.98, 0.5, R), t, 1, 0.3)
      b0 += len
    })
    if (bi >= iA && bi < iOut + 2) {
      const t = bi * bar
      st.drums.add(kick(0.9), t); st.drums.add(kick(0.55), t + 2.5 * beat)
      st.drums.add(xstick(0.7, R), t + beat, 1, 0.15); st.drums.add(xstick(0.65, R), t + 3 * beat, 1, 0.15)
      for (let h = 0; h < 8; h++) st.drums.add(hat(h % 2 ? 0.22 : 0.38, R), t + h * 0.5 * beat + (h % 2 ? 0.02 : 0), 1, -0.35)
    }
  })
  return master(st, { sec, room: 0.85, damp: 0.3, wetDb: -24, targetDb: -18 })
}

// =====================================================================
// 2) Canon in D — Johann Pachelbel (public domain), piano + strings
// =====================================================================
function kanon() {
  const R = rng(11), bpm = 64, beat = 60 / bpm, cd = 2 * beat, round = 8 * cd
  const prog = [[38, 45, 54, 50], [45, 52, 61, 57], [47, 54, 62, 59], [42, 49, 57, 54], [43, 50, 59, 55], [38, 45, 54, 50], [43, 50, 59, 55], [45, 52, 61, 57]]
  const ground = ['D3', 'A2', 'B2', 'F#2', 'G2', 'D2', 'G2', 'A2'].map(nm)
  const V1 = ['F#5', 'E5', 'D5', 'C#5', 'B4', 'A4', 'B4', 'C#5'].map(nm)
  const V2 = ['D5', 'C#5', 'B4', 'A4', 'G4', 'F#4', 'G4', 'E4'].map(nm)
  const V3 = ['D5', 'F#5', 'A5', 'G5', 'F#5', 'D5', 'F#5', 'E5', 'D5', 'B4', 'D5', 'A4', 'G4', 'B4', 'A4', 'G4'].map(nm)
  const rounds = 8, sec = rounds * round + cd * 2 + 5
  const st = {
    piano: Object.assign(new Stem(sec, 0.3), { target: -19 }), vln: Object.assign(new Stem(sec, 0.45), { target: -18 }),
    vln2: Object.assign(new Stem(sec, 0.45), { target: -23 }), cello: Object.assign(new Stem(sec, 0.35), { target: -23 }),
  }
  const lead = [], lead2 = [], low = []
  for (let r = 0; r < rounds; r++) {
    const t0 = r * round
    prog.forEach((c, k) => {
      const t = t0 + k * cd
      ;[c[0], c[1], c[2], c[3]].forEach((m, e) => st.piano.add(piano(m, (e === 0 ? 1.9 : 0.9) * beat, (e === 0 ? 0.55 : 0.4) * (0.92 + 0.12 * R())), t + e * 0.5 * beat + R() * 0.01, 1, (e - 1.5) * 0.15))
      if (r >= 4) st.piano.add(piano(c[2] + 12, 1.6 * beat, 0.3), t + 0.01, 1, 0.25)
      if (r >= 1) low.push({ t, d: cd, m: ground[k], v: 0.8 })
      if (r === 2 || r === 5) lead.push({ t, d: cd, m: V1[k], v: 0.8 })
      if (r === 3 || r === 6) lead.push({ t, d: cd, m: V2[k] + (r === 6 ? 12 : 0), v: 0.8 })
      if (r === 4 || r === 7) { lead.push({ t, d: beat, m: V3[2 * k], v: 0.78 }); lead.push({ t: t + beat, d: beat, m: V3[2 * k + 1], v: 0.74 }) }
      if (r === 5) lead2.push({ t, d: cd, m: V2[k], v: 0.7 })
      if (r === 7) lead2.push({ t, d: cd, m: V1[k], v: 0.7 })
    })
  }
  const te = rounds * round
  ;[38, 45, 50, 54, 57, 62].forEach((m, i) => st.piano.add(piano(m, 3 * beat, 0.5), te + i * 0.06))
  lead.push({ t: te, d: 3.5 * beat, m: nm('D5'), v: 0.75 }); lead2.push({ t: te, d: 3.5 * beat, m: nm('F#4'), v: 0.65 }); low.push({ t: te, d: 3.5 * beat, m: nm('D2'), v: 0.8 })
  st.vln.add(strings(lead, R), 0, 1, -0.25); st.vln2.add(strings(lead2, R), 0, 1, 0.3); st.cello.add(strings(low, R, 1400), 0, 1, 0.1)
  return master(st, { sec, room: 0.88, damp: 0.25, wetDb: -21, targetDb: -18.5 })
}

// =====================================================================
// 3) "Janji Suci" — original solo-piano ballad (C major, 66 BPM)
// =====================================================================
function janjiSuci() {
  const R = rng(23), bpm = 66, beat = 60 / bpm, bar = 4 * beat
  const LH = {
    C: [48, 55, 64, 60], 'G/B': [47, 55, 62, 59], Am7: [45, 52, 60, 55], Fmaj7: [41, 48, 57, 52], 'C/E': [40, 48, 55, 52], Dm7: [38, 45, 53, 48],
    Gsus4: [43, 50, 60, 55], G: [43, 50, 59, 55], F: [41, 48, 57, 53], Em7: [40, 47, 55, 50], 'G/F': [41, 50, 59, 55], A7: [45, 52, 61, 55], G7: [43, 50, 59, 53],
  }
  const A = [[['C', 4]], [['G/B', 4]], [['Am7', 4]], [['Fmaj7', 4]], [['C/E', 4]], [['Dm7', 4]], [['Gsus4', 2], ['G', 2]], [['C', 4]]]
  const B = [[['F', 4]], [['G', 4]], [['Em7', 4]], [['Am7', 4]], [['Dm7', 4]], [['G/F', 4]], [['Em7', 2], ['A7', 2]], [['Dm7', 2], ['G7', 2]]]
  const intro = [[['Fmaj7', 4]], [['Gsus4', 2], ['G', 2]]]
  const form = [...intro, ...A, ...B, ...A, [['F', 4]], [['C', 4]]]
  const melA = ['E5:1.5 D5:.5 C5:1 G4:1', 'D5:1.5 C5:.5 B4:2', 'C5:1 E5:1 A5:1.5 G5:.5', 'E5:3 r:1', 'G5:1.5 E5:.5 C5:1 E5:1', 'F5:1.5 E5:.5 D5:1 A4:1', 'C5:2 B4:2', 'C5:3 r:1']
  const melB = ['A5:1.5 G5:.5 F5:1 C5:1', 'D5:1.5 E5:.5 F5:1 D5:1', 'G5:2 E5:1 B4:1', 'C5:1.5 D5:.5 E5:2', 'F5:1.5 E5:.5 D5:1 C5:1', 'B4:2 D5:1 G5:1', 'G5:1 E5:1 C#5:1 A4:1', 'D5:2 F5:1 B4:1']
  const melEnd = [...melA.slice(0, 7), 'C5:4', 'A4:1 C5:1 F5:2', 'E5:1 G5:1 C6:2']
  const sec = form.length * bar + 5
  const st = {
    piano: Object.assign(new Stem(sec, 0.3), { target: -19 }), mel: Object.assign(new Stem(sec, 0.35), { target: -17 }),
    pad: Object.assign(new Stem(sec, 0.6), { target: -29 }), vln: Object.assign(new Stem(sec, 0.5), { target: -25 }),
  }
  const iA = intro.length, iB = iA + 8, iA2 = iB + 8
  const addMel = (bars, startBar, oct) => {
    let pos = 0
    for (const nt of seq(bars.join(' '))) {
      if (nt.m !== null) {
        const t = startBar * bar + pos * beat + R() * 0.012
        st.mel.add(piano(nt.m, nt.b * beat * 0.98, 0.72 * (0.93 + 0.12 * R())), t, 1, 0.05)
        if (oct) st.mel.add(piano(nt.m - 12, nt.b * beat * 0.98, 0.45), t + 0.005, 1, -0.05)
      }
      pos += nt.b
    }
  }
  addMel(melA, iA, false); addMel(melB, iB, false); addMel(melEnd, iA2, true)
  const vl = []
  form.forEach((spans, bi) => {
    let b0 = 0
    spans.forEach(([name, len]) => {
      const c = LH[name], t = bi * bar + b0 * beat
      const pat = len === 4 ? [0, 1, 2, 1, 3, 1, 2, 1] : [0, 1, 2, 3]
      pat.forEach((e, k) => st.piano.add(piano(c[e], (k === 0 ? len : 0.9) * beat * 0.5 * (k === 0 ? 2 : 1), (k === 0 ? 0.5 : 0.36) * (0.9 + 0.15 * R())), t + k * 0.5 * beat + R() * 0.01, 1, (e - 1.5) * 0.12))
      if (bi >= iB) st.pad.add(pad([c[1] + 12, c[2] + 12, c[3] + 12], len * beat, 0.45, R, 1300), t, 1, -0.2)
      if (bi >= iA2 && bi < form.length - 1) vl.push({ t, d: len * beat, m: c[2] + 12, v: 0.65 })
      b0 += len
    })
  })
  if (vl.length) st.vln.add(strings(vl, R, 2600), 0, 1, 0.35)
  const last = form.length * bar
  ;[36, 43, 52, 55, 60, 64, 72].forEach((m, i) => st.piano.add(piano(m, 4 * beat, 0.45), last - bar + i * 0.05))
  return master(st, { sec, room: 0.86, damp: 0.3, wetDb: -21, targetDb: -19 })
}

fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(DBG, { recursive: true })
const tracks = { 'senja-berdua': senjaBerdua, 'kanon-d': kanon, 'janji-suci': janjiSuci }
const only = process.argv[2]
for (const [slug, fn] of Object.entries(tracks)) {
  if (only && only !== slug) continue
  const t = Date.now()
  const { L, R, report } = fn()
  { let nan = 0, first = -1; for (let i = 0; i < L.length; i++) if (!Number.isFinite(L[i]) || !Number.isFinite(R[i])) { nan++; if (first < 0) first = i } ; if (nan) console.log('NaN samples', nan, 'first at', (first / SR).toFixed(2)) }
  encode(L, R, OUT + slug + '.mp3')
  spectrogram(L, R, DBG + slug + '.png')
  console.log(slug, (L.length / SR).toFixed(1) + 's', JSON.stringify(report), ((Date.now() - t) / 1000).toFixed(1) + 's render', (fs.statSync(OUT + slug + '.mp3').size / 1024).toFixed(0) + 'KB')
}
