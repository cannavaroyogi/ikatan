import type { Metadata } from 'next'
import OrderForm from '@/components/forms/OrderForm'

export const metadata: Metadata = { title: 'Formulir pemesanan', robots: { index: false, follow: false } }

export default async function OrderFormPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return <OrderForm token={token} />
}
