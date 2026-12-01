import { redirect } from 'next/navigation';
import { getSystemInitState } from '@/lib/systemState';
import SetupClient from './SetupClient';

export const dynamic = 'force-dynamic';

export default async function SetupPage(props) {
  const searchParams = props?.searchParams ? await props.searchParams : {};
  const state = await getSystemInitState();

  if (state.status === 'INITIALIZED') {
    redirect('/login');
  }

  return <SetupClient initialState={state} initialParams={searchParams} />;
}
