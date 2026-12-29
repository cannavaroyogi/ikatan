import { Suspense } from 'react'
import Editor from '@/components/dashboard/Editor'

export default async function EditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <Suspense><Editor id={id} /></Suspense>
}
