import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { getSystemInitState } from '@/lib/systemState';
import LoginForm from './LoginForm';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  // 1. Authenticated session check
  let user = null;
  try {
    user = await getSessionUser();
  } catch {
    user = null;
  }

  if (user) {
    redirect('/dashboard');
  }

  // 2. Authoritative system initialization state check
  const state = await getSystemInitState();

  if (state.status === 'UNINITIALIZED') {
    redirect('/setup');
  }

  if (state.status === 'SETUP_CONFIGURATION_REQUIRED') {
    redirect('/setup?state=config_required');
  }

  if (state.status === 'RECOVERY_REQUIRED') {
    redirect('/setup?state=recovery_required');
  }

  if (state.status === 'DATABASE_UNAVAILABLE') {
    redirect('/setup?state=db_unavailable');
  }

  // State is INITIALIZED: Render login form directly with zero flicker
  return <LoginForm />;
}
