// Active Branch Context API Route Handler
import { getSessionUser } from '@/lib/auth';
import { apiSuccess, apiError } from '@/lib/security';
import { BRANCH_COOKIE_NAME, resolveReadBranchContext, getUserBranchScope } from '@/lib/branch';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const user = await getSessionUser();
  if (!user) return apiError('Unauthorized: please sign in', 401);

  try {
    const ctx = await resolveReadBranchContext(request, user);
    return apiSuccess({
      activeBranchId: ctx.activeBranchId,
      isAllBranches: ctx.isAllBranches,
      isCentral: ctx.isCentral,
      canViewAll: ctx.canViewAll,
      branches: ctx.branches,
      allowedBranchIds: ctx.allowedBranchIds,
    });
  } catch (err) {
    return apiError(err.message, err.status || 403);
  }
}

export async function POST(request) {
  const user = await getSessionUser();
  if (!user) return apiError('Unauthorized: please sign in', 401);

  try {
    const body = await request.json();
    const raw = (body?.branchId ?? '').toString().trim();
    const scope = await getUserBranchScope(user);

    let nextValue;
    if (raw.toUpperCase() === 'ALL') {
      if (!scope.canViewAll) {
        return apiError('Access forbidden: All Branches view is restricted to authorized central roles.', 403);
      }
      nextValue = 'ALL';
    } else {
      const bid = parseInt(raw, 10);
      if (!bid || !scope.allowedBranchIds.includes(bid)) {
        return apiError('Access forbidden: you are not authorized to switch to the selected branch.', 403);
      }
      nextValue = String(bid);
    }

    const res = apiSuccess({
      activeBranchId: nextValue === 'ALL' ? 'ALL' : Number(nextValue),
      isAllBranches: nextValue === 'ALL',
      branches: scope.branches,
      canViewAll: scope.canViewAll,
      isCentral: scope.isCentral,
    }, 'Active branch updated');

    const isHttps = (process.env.NEXT_PUBLIC_APP_URL || '').startsWith('https');
    res.cookies.set(BRANCH_COOKIE_NAME, nextValue, {
      httpOnly: false,
      secure: isHttps,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch (err) {
    return apiError(err.message, err.status || 400);
  }
}
