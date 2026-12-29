// Package prices shown in the UI. The amount actually charged always comes from the server (packages.price_idr);
// `was` is the crossed-out "normal" price the business team shows next to it as a promo.
export const PRICES = {
  basic: { now: 25000, was: 50000 },
  premium: { now: 75000, was: 100000 },
} as const
/** Paket Desain Sendiri: we put the couple's own video/HTML design online. No promo framing. */
export const CUSTOM_PRICE = 15000
export const pkgName = (k: string) => (k === 'premium' ? 'Premium' : k === 'custom' ? 'Desain Sendiri' : 'Basic')
export const UPGRADE_PRICE = PRICES.premium.now - PRICES.basic.now

export const idr = (n: number) => n.toLocaleString('id-ID')
export const pct = (k: keyof typeof PRICES) => Math.round((1 - PRICES[k].now / PRICES[k].was) * 100)

/** The crossed-out normal price, announced to screen readers as such. */
export function Was({ k, style }: { k: keyof typeof PRICES; style?: React.CSSProperties }) {
  return <del aria-label={`Harga normal Rp${idr(PRICES[k].was)}`} style={{ color: '#8A8F8B', fontWeight: 600, textDecorationThickness: 2, ...style }}>Rp{idr(PRICES[k].was)}</del>
}
