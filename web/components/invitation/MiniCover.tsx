'use client'
import { useEffect, useRef, useState } from 'react'
import { COVERS } from './covers'
import type { Content } from '@/lib/types'

/** Live, scaled-down render of a theme cover (390×844 artboard) — used for thumbnails. */
export function MiniCover({ template, content, guest = null, className = 'mini-cover', style }: { template: string; content: Content; guest?: string | null; className?: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null)
  const [s, setS] = useState(0.4)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setS(el.clientWidth / 390))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const C = (COVERS[template] || COVERS.sage).C
  return (
    <div ref={ref} className={className} style={{ position: 'relative', overflow: 'hidden', ...style }} aria-hidden="true" inert>
      <div style={{ position: 'absolute', top: 0, left: 0, width: 390, height: 844, transformOrigin: 'top left', transform: `scale(${s})` }}><C c={content} guest={guest} onOpen={() => {}} /></div>
    </div>
  )
}
