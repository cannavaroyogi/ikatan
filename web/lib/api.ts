'use client'

export class ApiError extends Error {
  status: number
  code: string
  fields?: Record<string, string>
  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message)
    this.status = status
    this.code = code
    this.fields = fields
  }
}

function csrf(): string {
  const m = document.cookie.match(/(?:^|;\s*)ikatan_csrf=([^;]+)/)
  return m ? decodeURIComponent(m[1]) : ''
}

let csrfReady: Promise<void> | null = null
async function ensureCsrf() {
  if (csrf()) return
  csrfReady ??= fetch('/v1/auth/me', { credentials: 'same-origin' }).then(() => undefined)
  await csrfReady
}

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const method = opts.method || 'GET'
  const headers: Record<string, string> = {}
  if (method !== 'GET') {
    await ensureCsrf()
    headers['X-CSRF-Token'] = csrf()
    headers['Content-Type'] = 'application/json'
  }
  const res = await fetch(path, { method, headers, credentials: 'same-origin', body: opts.body === undefined ? undefined : JSON.stringify(opts.body) })
  const text = await res.text()
  let data: any = null
  try { data = text ? JSON.parse(text) : null } catch { /* non-JSON */ }
  if (!res.ok) {
    const e = data?.error
    throw new ApiError(res.status, e?.code || 'HTTP_' + res.status, e?.message || 'Terjadi kesalahan, coba lagi', e?.fields)
  }
  return data as T
}

export function errMsg(e: unknown) {
  return e instanceof ApiError ? e.message : 'Koneksi bermasalah, coba lagi'
}
