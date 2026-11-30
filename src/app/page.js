import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let user = null;
  try {
    user = await getSessionUser();
  } catch {
    user = null;
  }

  if (user) {
    redirect('/dashboard');
  }

  // Check if system requires initial SuperAdmin setup on clean database
  try {
    const totalUsers = await query(`SELECT COUNT(*) as userCount FROM users`);
    const userCount = totalUsers[0]?.userCount || 0;
    if (userCount === 0) {
      redirect('/setup');
    }
  } catch {
    // If DB is initializing or unreachable, redirect to setup where connectivity notice is shown
    redirect('/setup');
  }

  redirect('/login');
}
