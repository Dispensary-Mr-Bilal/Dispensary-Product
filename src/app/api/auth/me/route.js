// Current User Profile & Effective Permissions Route Handler
import { getSessionUser } from '@/lib/auth';
import { getRolePermissions, normalizeRole } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    const response = apiError('Not authenticated', 401);
    // Explicitly delete any stale session cookie
    response.cookies.set('dispensary_session', '', {
      path: '/',
      maxAge: 0,
      httpOnly: true,
      expires: new Date(0),
    });
    return response;
  }

  const normRole = normalizeRole(user.role);
  const permissions = await getRolePermissions(normRole);

  const response = apiSuccess({
    user,
    permissions: normRole === 'SuperAdmin' ? 'ALL' : permissions,
  });

  response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  return response;
}
