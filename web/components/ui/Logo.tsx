import Link from 'next/link'

export function Logo({ href = '/', size = 28 }: { href?: string; size?: number }) {
  return (
    <Link href={href} className="brand" aria-label="ikatan.live beranda">
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" strokeWidth="1.8" aria-hidden="true">
        <circle cx="12" cy="16" r="8" stroke="#2F4A3A" /><circle cx="20" cy="16" r="8" stroke="#B07A1E" />
      </svg>
      <span className="brand-name" style={{ fontSize: size - 2 }}>ikatan<span>.live</span></span>
    </Link>
  )
}
