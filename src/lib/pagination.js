// Dispensary ERP Unified Server-Side Pagination & Query Helpers

/**
 * Parses and validates pagination query parameters from URLSearchParams or Request URL.
 * Enforces allowed limits [10, 25, 50, 100] and positive integer page numbers.
 *
 * @param {URLSearchParams|string} searchParams - Search params or URL
 * @param {number} defaultLimit - Default rows per page (default: 25)
 * @returns {object} Parsed pagination configuration and metadata builder
 */
export function parsePaginationParams(searchParams, defaultLimit = 25) {
  let params;
  if (typeof searchParams === 'string') {
    try {
      const url = new URL(searchParams, 'http://localhost');
      params = url.searchParams;
    } catch {
      params = new URLSearchParams(searchParams);
    }
  } else if (searchParams instanceof URLSearchParams) {
    params = searchParams;
  } else if (searchParams?.searchParams instanceof URLSearchParams) {
    params = searchParams.searchParams;
  } else if (typeof searchParams === 'object' && searchParams !== null) {
    params = new URLSearchParams(searchParams);
  } else {
    params = new URLSearchParams();
  }

  const pageParam = params.get('page');
  const limitParam = params.get('limit');
  const isPaginated = pageParam !== null || limitParam !== null;

  // Sanitize page: must be a positive integer >= 1
  const rawPage = parseInt(pageParam || '1', 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  // Sanitize limit: strictly allow only [10, 25, 50, 100]
  const allowedLimits = [10, 25, 50, 100];
  const rawLimit = parseInt(limitParam || String(defaultLimit), 10);
  const limit = allowedLimits.includes(rawLimit) ? rawLimit : defaultLimit;

  const offset = (page - 1) * limit;

  return {
    isPaginated,
    page,
    limit,
    offset,
    allowedLimits,
    buildMeta: (total = 0) => {
      const totalCount = Math.max(0, parseInt(total, 10) || 0);
      const totalPages = Math.max(1, Math.ceil(totalCount / limit));
      return {
        page,
        limit,
        total: totalCount,
        totalPages,
      };
    },
  };
}

/**
 * Validates a requested sort column against an authorized allowlist.
 * Prevents SQL injection in ORDER BY clauses.
 */
export function validateSortField(requestedField, allowedFields, defaultField) {
  if (!requestedField || typeof requestedField !== 'string') return defaultField;
  const cleanField = requestedField.trim();
  return allowedFields.includes(cleanField) ? cleanField : defaultField;
}

/**
 * Validates sort order direction ('ASC' or 'DESC').
 */
export function validateSortOrder(requestedOrder, defaultOrder = 'DESC') {
  if (!requestedOrder || typeof requestedOrder !== 'string') return defaultOrder;
  const upper = requestedOrder.trim().toUpperCase();
  return upper === 'ASC' || upper === 'DESC' ? upper : defaultOrder;
}
