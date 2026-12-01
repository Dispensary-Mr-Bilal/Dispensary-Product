import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { getSystemInitState } from '@/lib/systemState';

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

  const state = await getSystemInitState();

  if (state.status === 'INITIALIZED') {
    redirect('/login');
  }

  if (state.status === 'UNINITIALIZED') {
    redirect('/setup');
  }

  if (state.status === 'SETUP_CONFIGURATION_REQUIRED') {
    redirect('/setup?state=config_required');
  }

  if (state.status === 'RECOVERY_REQUIRED') {
    redirect('/setup?state=recovery_required');
  }

  // DATABASE_UNAVAILABLE or any unexpected state
  redirect('/setup?state=db_unavailable');
}
