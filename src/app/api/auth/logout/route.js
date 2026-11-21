// Logout Route Handler with Session Invalidation
import { clearSessionCookie, getSessionUser } from '@/lib/auth';
import { apiSuccess } from '@/lib/security';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST() {
  const user = await getSessionUser();
  if (user) {
    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'USER_LOGOUT',
      module: 'administration',
      recordId: user.id,
      details: { role: user.role },
    });
  }

  await clearSessionCookie();
  const response = apiSuccess(null, 'Logged out successfully');
  response.cookies.set('dispensary_session', '', {
    path: '/',
    maxAge: 0,
    httpOnly: true,
    expires: new Date(0),
  });
  return response;
}
