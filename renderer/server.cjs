// ikatan renderer: films /render/reel/<id> into a vertical MP4 for WhatsApp/Instagram Stories.
//
// POST /render {"url": "<ALLOWED_ORIGIN>/render/reel/<id>?t=…"} → 200 video/mp4 (or 4xx/5xx text).
// One job at a time (the worker sends them one by one anyway; a second request gets 429). The page is stepped frame
// by frame through window.__film (see web/components/invitation/story/ReelFilm.tsx) on a virtual clock, so the video
// plays at true speed however slow each screenshot is. Audio: the invitation's music, faded in/out, if it has one.
'use strict'
const http = require('node:http')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { chromium } = require('playwright-core')

const PORT = Number(process.env.PORT || 8090)
const ORIGIN = (process.env.ALLOWED_ORIGIN || 'http://127.0.0.1:3000').replace(/\/$/, '')
// @ffmpeg-installer/linux-x64 ships only the static binary (no JS entry point), so resolve its folder via package.json
const FFMPEG = process.env.FFMPEG_PATH || path.join(path.dirname(require.resolve('@ffmpeg-installer/linux-x64/package.json')), 'ffmpeg')
const EXE = process.env.CHROME_PATH || undefined // default: the browser that ships with the Playwright image
const FPS = Number(process.env.FPS || 30)
const SCALE = Number(process.env.SCALE || 2) // 360×640 CSS px × 2 = 720×1280
const JOB_TIMEOUT = Number(process.env.JOB_TIMEOUT_MS || 8 * 60_000)
const HOLD = 0.6 // seconds on the first frame so the opening entrance can play
const END = 3.6 // seconds of end card (fades in over the first 0.6 s)

const log = (msg, extra = {}) => console.log(JSON.stringify({ time: new Date().toISOString(), level: 'INFO', msg, ...extra }))
const warn = (msg, extra = {}) => console.log(JSON.stringify({ time: new Date().toISOString(), level: 'ERROR', msg, ...extra }))

function allowed(u) {
  try {
    const x = new URL(u)
    return x.origin === ORIGIN && /^\/render\/reel\/[0-9a-f-]{36}$/.test(x.pathname) && x.searchParams.has('t')
  } catch { return false }
}

async function download(url, file) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`music ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length > 30 << 20) throw new Error('music too large')
  fs.writeFileSync(file, buf)
}

async function render(url, signal) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reel-'))
  const out = path.join(dir, 'out.mp4')
  let browser, ff
  try {
    browser = await chromium.launch({ executablePath: EXE, args: ['--disable-dev-shm-usage', '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb'] })
    signal.addEventListener('abort', () => browser.close().catch(() => {}))
    const page = await (await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: SCALE, reducedMotion: 'no-preference', locale: 'id-ID', timezoneId: 'Asia/Jakarta' })).newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    const res = await page.goto(url, { waitUntil: 'networkidle', timeout: 60_000 })
    if (!res || res.status() !== 200) throw new Error(`page ${res ? res.status() : 'no response'}`)
    await page.waitForFunction(() => window.__film && window.__film.ready, null, { timeout: 60_000 })
    const { screens, music } = await page.evaluate(() => ({ screens: window.__film.screens, music: window.__film.music }))
    // pace: ~1.45 s per screen, so a full opening lasts about 13–14 s; whole video ≈ 18 s
    const reel = Math.min(15, Math.max(8, screens * 1.45))
    const total = HOLD + reel + END
    const n = Math.round(total * FPS)

    let audio = null
    if (music) {
      try { audio = path.join(dir, 'music'); await download(new URL(music, ORIGIN).href, audio) } catch (e) { warn('music skipped', { err: String(e) }); audio = null }
    }
    const args = ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-']
    if (audio) args.push('-i', audio)
    args.push('-map', '0:v')
    if (audio) args.push('-map', '1:a', '-af', `afade=t=in:d=0.8,afade=t=out:st=${(total - 2).toFixed(2)}:d=2`, '-c:a', 'aac', '-b:a', '128k')
    args.push('-t', total.toFixed(2), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-movflags', '+faststart', out)
    ff = spawn(FFMPEG, args, { stdio: ['pipe', 'ignore', 'pipe'] })
    let fferr = ''
    ff.stderr.on('data', (d) => { fferr += d })
    const ffDone = new Promise((resolve, reject) => ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error('ffmpeg: ' + fferr.slice(0, 300))))))
    ff.stdin.on('error', () => {})

    for (let i = 0; i < n; i++) {
      if (signal.aborted) throw new Error('timeout')
      const t = i / FPS
      const u = Math.min(screens, Math.max(0, (t - HOLD) / reel) * screens)
      const e = Math.min(1, Math.max(0, (t - HOLD - reel) / 0.6))
      await page.evaluate(async ({ u, e, ms }) => { await window.__film.seek(u); window.__film.end(e); window.__film.tick(ms) }, { u, e, ms: t * 1000 })
      const jpg = await page.screenshot({ type: 'jpeg', quality: 90 })
      if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once('drain', r))
    }
    ff.stdin.end()
    await ffDone
    if (errors.length) warn('page errors during render', { errors: errors.slice(0, 3) })
    return { file: out, dir, frames: n, seconds: total }
  } catch (e) {
    if (ff && ff.exitCode === null) ff.kill('SIGKILL')
    fs.rmSync(dir, { recursive: true, force: true })
    throw e
  } finally {
    if (browser) await browser.close().catch(() => {})
  }
}

// ---------- customer videos ("Desain Sendiri · Video") ----------
// POST /transcode <raw video> → 200 video/mp4 (720p H.264 + AAC, faststart) or 422 text/plain (reason for the customer)
// POST /poster <mp4> → 200 image/jpeg (a frame near the start)
const MAX_UPLOAD = 100 << 20
const MAX_SECONDS = 10 * 60
const TRANSCODE_TIMEOUT = Number(process.env.TRANSCODE_TIMEOUT_MS || 15 * 60_000)

class UserError extends Error {}

function run(args, signal) {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, args, { stdio: ['ignore', 'ignore', 'pipe'] })
    let err = ''
    p.stderr.on('data', (d) => { err += d; if (err.length > 200_000) err = err.slice(-100_000) })
    const kill = () => p.kill('SIGKILL')
    signal.addEventListener('abort', kill)
    p.on('close', (code) => { signal.removeEventListener('abort', kill); resolve({ code, err }) })
    p.on('error', reject)
  })
}

async function saveBody(req, file) {
  let n = 0
  const out = fs.createWriteStream(file)
  for await (const c of req) {
    n += c.length
    if (n > MAX_UPLOAD) { out.destroy(); throw new UserError('Video terlalu besar (maksimal 90 MB)') }
    if (!out.write(c)) await new Promise((r) => out.once('drain', r))
  }
  await new Promise((r, j) => out.end((e) => (e ? j(e) : r())))
  return n
}

async function transcode(req, signal) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-'))
  try {
    const input = path.join(dir, 'in'), out = path.join(dir, 'out.mp4')
    await saveBody(req, input)
    // probe: ffmpeg with no output prints the stream info and exits non-zero, which is fine here
    const probe = await run(['-hide_banner', '-i', input], signal)
    if (!/Stream #\d+:\d+.*: Video:/.test(probe.err)) throw new UserError('File ini tidak berisi video yang bisa dibaca')
    const m = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(probe.err)
    const secs = m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0
    if (secs > MAX_SECONDS) throw new UserError('Durasi video maksimal 10 menit')
    // shorter side at most 720 px, even dimensions; phones' rotation metadata is applied by ffmpeg (autorotate)
    const scale = "scale='trunc(min(1,720/min(iw,ih))*iw/2)*2':'trunc(min(1,720/min(iw,ih))*ih/2)*2'"
    const r = await run(['-hide_banner', '-loglevel', 'error', '-y', '-i', input, '-map', '0:v:0', '-map', '0:a:0?', '-vf', scale,
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-maxrate', '3M', '-bufsize', '6M', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
      '-c:a', 'aac', '-b:a', '128k', '-ac', '2', '-movflags', '+faststart', '-max_muxing_queue_size', '1024', out], signal)
    if (signal.aborted) throw new Error('timeout')
    if (r.code !== 0 || !fs.existsSync(out)) throw new UserError('Video tidak bisa diproses. Coba ekspor ulang sebagai MP4 (H.264).')
    return { dir, file: out, seconds: Math.round(secs) }
  } catch (e) { fs.rmSync(dir, { recursive: true, force: true }); throw e }
}

async function poster(req, signal) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-'))
  try {
    const input = path.join(dir, 'in.mp4'), out = path.join(dir, 'p.jpg')
    await saveBody(req, input)
    for (const at of ['1', '0']) {
      await run(['-hide_banner', '-loglevel', 'error', '-y', '-ss', at, '-i', input, '-frames:v', '1', '-q:v', '4', out], signal)
      if (fs.existsSync(out) && fs.statSync(out).size > 0) return { dir, file: out }
    }
    throw new Error('no poster frame')
  } catch (e) { fs.rmSync(dir, { recursive: true, force: true }); throw e }
}

async function job(req, res, name, timeoutMs, fn, type) {
  if (busy) { res.writeHead(429, { 'Content-Type': 'text/plain' }).end('busy'); return }
  busy = true
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), timeoutMs)
  res.on('close', () => { if (!res.writableEnded) ac.abort() })
  const t0 = Date.now()
  try {
    const r = await fn(req, ac.signal)
    const size = fs.statSync(r.file).size
    log(name, { bytes: size, seconds: r.seconds, took_s: Math.round((Date.now() - t0) / 1000) })
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': size })
    fs.createReadStream(r.file).pipe(res).on('close', () => fs.rmSync(r.dir, { recursive: true, force: true }))
  } catch (e) {
    const user = e instanceof UserError
    ;(user ? log : warn)(name + ' failed', { err: String(e && e.message || e).slice(0, 300) })
    if (!res.headersSent) res.writeHead(user ? 422 : 500, { 'Content-Type': 'text/plain; charset=utf-8' }).end(String(e && e.message || e).slice(0, 300))
  } finally {
    clearTimeout(timer)
    busy = false
  }
}

let busy = false
const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/healthz') { res.end(busy ? 'busy' : 'ok'); return }
  if (req.method === 'POST' && req.url === '/transcode') return job(req, res, 'transcoded', TRANSCODE_TIMEOUT, transcode, 'video/mp4')
  if (req.method === 'POST' && req.url === '/poster') return job(req, res, 'poster', 60_000, poster, 'image/jpeg')
  if (req.method !== 'POST' || req.url !== '/render') { res.writeHead(404).end(); return }
  let body = ''
  for await (const c of req) { body += c; if (body.length > 4096) { res.writeHead(413).end(); return } }
  let url
  try { url = JSON.parse(body).url } catch { /* fallthrough */ }
  if (!allowed(url)) { res.writeHead(400, { 'Content-Type': 'text/plain' }).end('url not allowed'); return }
  if (busy) { res.writeHead(429, { 'Content-Type': 'text/plain' }).end('busy'); return }
  busy = true
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), JOB_TIMEOUT)
  req.on('close', () => { if (!res.writableEnded) ac.abort() }) // the worker gave up
  const id = new URL(url).pathname.split('/').pop()
  const t0 = Date.now()
  try {
    const r = await render(url, ac.signal)
    const size = fs.statSync(r.file).size
    log('rendered', { reel: id, frames: r.frames, seconds: r.seconds, bytes: size, took_s: Math.round((Date.now() - t0) / 1000) })
    res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': size })
    fs.createReadStream(r.file).pipe(res).on('close', () => fs.rmSync(r.dir, { recursive: true, force: true }))
  } catch (e) {
    warn('render failed', { reel: id, err: String(e && e.message || e).slice(0, 300) })
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain' }).end(String(e && e.message || e).slice(0, 300))
  } finally {
    clearTimeout(timer)
    busy = false
  }
})
server.requestTimeout = 0 // renders take minutes
server.listen(PORT, () => log('renderer listening', { port: PORT, origin: ORIGIN, fps: FPS, scale: SCALE }))
process.on('SIGTERM', () => server.close(() => process.exit(0)))
