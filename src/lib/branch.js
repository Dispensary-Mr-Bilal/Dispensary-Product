// Centralized Server-Side Multi-Branch Authorization & Context Helper
import { cookies } from 'next/headers';
import { query } from './db';
import { normalizeRole } from './permissions-config';

export const BRANCH_COOKIE_NAME = 'dms_active_branch';
export const CENTRAL_MANAGEMENT_ROLES = ['SuperAdmin', 'Admin', 'MedicalDirector', 'Auditor', 'Accountant', 'HRManager'];

/**
 * Determines whether a user has central multi-branch access (e.g., SuperAdmin or central role with no branch lock).
 */
export function isCentralUser(user) {
  if (!user) return false;
  const role = normalizeRole(user.role);
  if (role === 'SuperAdmin') return true;
  if (CENTRAL_MANAGEMENT_ROLES.includes(role) && !user.branchId) return true;
  return false;
}

/**
 * Returns the branches this user is authorized to access, plus central capability flags.
 */
export async function getUserBranchScope(user) {
  if (!user) {
    return {
      isCentral: false,
      canViewAll: false,
      branches: [],
      allowedBranchIds: [],
      defaultBranchId: null,
    };
  }

  const central = isCentralUser(user);
  const allBranches = await query(
    `SELECT id, name, code, address, phone, manager_user_id, manager_name, status, config_json
     FROM branches
     ORDER BY id ASC`
  ).catch(async () => {
    // Fallback if Migration 007 columns are not yet applied
    return query(`SELECT id, name, code, address, phone, status FROM branches ORDER BY id ASC`);
  });

  if (central) {
    return {
      isCentral: true,
      canViewAll: true,
      branches: allBranches,
      allowedBranchIds: allBranches.map((b) => Number(b.id)),
      defaultBranchId: user.branchId ? Number(user.branchId) : (allBranches[0]?.id ? Number(allBranches[0].id) : null),
    };
  }

  // Check explicit user_branch_access grants + assigned user.branchId
  let explicitGrants = [];
  try {
    explicitGrants = await query(
      `SELECT branch_id, is_default FROM user_branch_access WHERE user_id = ?`,
      [user.id]
    );
  } catch (err) {
    if (err?.code !== 'ER_NO_SUCH_TABLE') throw err;
  }

  const allowedSet = new Set();
  if (user.branchId) allowedSet.add(Number(user.branchId));
  let defaultBranchId = user.branchId ? Number(user.branchId) : null;

  for (const g of explicitGrants) {
    allowedSet.add(Number(g.branch_id));
    if (g.is_default && !defaultBranchId) {
      defaultBranchId = Number(g.branch_id);
    }
  }

  const allowedBranches = allBranches.filter((b) => allowedSet.has(Number(b.id)));
  if (!defaultBranchId && allowedBranches.length > 0) {
    defaultBranchId = Number(allowedBranches[0].id);
  }

  return {
    isCentral: false,
    canViewAll: allowedBranches.length > 1 && CENTRAL_MANAGEMENT_ROLES.includes(normalizeRole(user.role)),
    branches: allowedBranches,
    allowedBranchIds: Array.from(allowedSet),
    defaultBranchId,
  };
}

/**
 * Resolves the requested branch context for READ queries (`'ALL'` or numeric branchId).
 * Enforces server-side branch isolation: branch-restricted users cannot read another branch.
 */
export async function resolveReadBranchContext(request, user) {
  const scope = await getUserBranchScope(user);
  const url = request?.url ? new URL(request.url) : null;
  const queryParam = url ? url.searchParams.get('branchId') : null;
  const headerParam = request?.headers?.get?.('x-branch-id') || null;
  let cookieVal = null;
  try {
    const cookieStore = await cookies();
    cookieVal = cookieStore.get(BRANCH_COOKIE_NAME)?.value || null;
  } catch {
    // Non-request context
  }

  const requested = (queryParam ?? headerParam ?? cookieVal ?? '').toString().trim();

  if (requested.toUpperCase() === 'ALL') {
    if (!scope.canViewAll) {
      const err = new Error('Access forbidden: consolidated All Branches view requires central authorization.');
      err.status = 403;
      throw err;
    }
    return { ...scope, activeBranchId: 'ALL', isAllBranches: true };
  }

  if (requested && /^\d+$/.test(requested)) {
    const bid = Number(requested);
    if (!scope.allowedBranchIds.includes(bid)) {
      const err = new Error('Access forbidden: you are not authorized to access the requested dispensary branch.');
      err.status = 403;
      throw err;
    }
    return { ...scope, activeBranchId: bid, isAllBranches: false };
  }

  // Default: central users default to 'ALL' when no branch cookie is set; branch users default to their branch
  if (scope.canViewAll && !cookieVal) {
    return { ...scope, activeBranchId: 'ALL', isAllBranches: true };
  }

  return {
    ...scope,
    activeBranchId: scope.defaultBranchId || null,
    isAllBranches: !scope.defaultBranchId && scope.canViewAll,
  };
}

/**
 * Resolves and strictly validates the target branch ID for WRITE operations.
 * Rejects ambiguous 'ALL' context and rejects inactive branches.
 */
export async function resolveWriteBranchId(request, user, explicitBranchId = null) {
  const scope = await getUserBranchScope(user);
  let cookieVal = null;
  try {
    const cookieStore = await cookies();
    cookieVal = cookieStore.get(BRANCH_COOKIE_NAME)?.value || null;
  } catch {
    // ignore
  }

  const headerParam = request?.headers?.get?.('x-branch-id') || null;
  if (
    explicitBranchId == null &&
    headerParam &&
    cookieVal &&
    headerParam.toString().trim().toUpperCase() !== 'ALL' &&
    cookieVal.toString().trim().toUpperCase() !== 'ALL' &&
    headerParam.toString().trim() !== cookieVal.toString().trim()
  ) {
    const err = new Error('Active dispensary branch changed in another tab or window. Please refresh and confirm the target branch before submitting.');
    err.status = 409;
    throw err;
  }
  const userAssignedBranchId = user?.branchId ? Number(user.branchId) : null;
  const raw = explicitBranchId ?? headerParam ?? cookieVal ?? (scope.canViewAll ? userAssignedBranchId : scope.defaultBranchId);
  const str = (raw ?? '').toString().trim();

  if (!str || str.toUpperCase() === 'ALL') {
    // If there is only 1 active branch in the entire system, use it automatically for convenience
    const activeBranches = scope.branches.filter((b) => b.status === 'active');
    if (activeBranches.length === 1) {
      return Number(activeBranches[0].id);
    }
    const err = new Error('Please select a specific dispensary branch before submitting this transaction.');
    err.status = 400;
    throw err;
  }

  if (!/^\d+$/.test(str)) {
    const err = new Error('Invalid branch identifier.');
    err.status = 400;
    throw err;
  }

  const branchId = Number(str);
  if (!scope.allowedBranchIds.includes(branchId)) {
    const err = new Error('Access forbidden: you are not authorized to perform operations in the selected branch.');
    err.status = 403;
    throw err;
  }

  const targetBranch = scope.branches.find((b) => Number(b.id) === branchId);
  if (!targetBranch) {
    const err = new Error('Selected dispensary branch was not found.');
    err.status = 404;
    throw err;
  }
  if (targetBranch.status !== 'active') {
    const err = new Error(`Branch '${targetBranch.name}' is inactive and cannot accept new operational transactions.`);
    err.status = 400;
    throw err;
  }

  return branchId;
}

/**
 * Verifies a single record's branch ownership when a non-central user accesses or mutates it by ID.
 */
export function assertRecordBranchAccess(scope, recordBranchId) {
  if (scope.isCentral || scope.canViewAll) return;
  if (recordBranchId === null || recordBranchId === undefined) return; // Legacy unassigned record
  if (!scope.allowedBranchIds.includes(Number(recordBranchId))) {
    const err = new Error('Access forbidden: record belongs to another dispensary branch.');
    err.status = 403;
    throw err;
  }
}
