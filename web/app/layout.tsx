import type { Metadata, Viewport } from 'next'
import { headers } from 'next/headers'
import './globals.css'
import { fontVars } from '@/lib/fonts'
import { ToastProvider } from '@/components/ui/Toast'

export const metadata: Metadata = {
  title: { default: 'ikatan.live — Undangan pernikahan digital', template: '%s · ikatan.live' },
  description: 'Bikin undangan pernikahan digital se-sat-set ini: pilih tema, isi data, sebar ke WhatsApp. RSVP, ucapan, peta & amplop digital. Mulai Rp25.000.',
  icons: { icon: '/icon.svg' },
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#2F4A3A' }

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await headers() // dynamic rendering: required for the per-request CSP nonce
  return (
    <html lang="id" className={fontVars}>
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  )
}
