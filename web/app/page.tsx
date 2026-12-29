import { cookies } from 'next/headers'
import Landing from '@/components/landing/Landing'

export default async function Home() {
  const loggedIn = (await cookies()).has('ikatan_session')
  return <Landing loggedIn={loggedIn} />
}
