import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let user = null;
  try {
    user = await getSessionUser();
  } catch (err) {
    user = null;
  }

  if (user) {
    redirect('/dashboard');
  } else {
    redirect('/login');
  }
}
