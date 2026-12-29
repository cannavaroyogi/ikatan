'use client'
import { useEffect, useState } from 'react'

/** Short celebratory burst (skipped automatically under prefers-reduced-motion via CSS). */
export function Confetti({ fire }: { fire: number }) {
  const [pieces, setPieces] = useState<{ id: number; left: number; delay: number; color: string; rot: number }[]>([])
  useEffect(() => {
    if (!fire) return
    const colors = ['#D9B77E', '#2F4A3A', '#E9A0B8', '#A9C2AE', '#B07A1E']
    setPieces(Array.from({ length: 60 }, (_, i) => ({ id: fire * 100 + i, left: Math.random() * 100, delay: Math.random() * 0.5, color: colors[i % colors.length], rot: Math.random() * 360 })))
    const t = setTimeout(() => setPieces([]), 3200)
    return () => clearTimeout(t)
  }, [fire])
  return <>{pieces.map((p) => <span key={p.id} className="confetti" aria-hidden="true" style={{ left: p.left + 'vw', background: p.color, animationDelay: p.delay + 's', transform: `rotate(${p.rot}deg)`, borderRadius: p.id % 3 ? 2 : '50%' }} />)}</>
}
