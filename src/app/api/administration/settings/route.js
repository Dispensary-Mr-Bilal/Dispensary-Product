// Module 16: System Settings & Clinic Configuration Route Handler
import { query } from '@/lib/db';
import { authorize } from '@/lib/authorization';
import { apiSuccess, apiError } from '@/lib/security';
import { logAudit } from '@/lib/audit';


export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request) {
  const { authorized, user } = await authorize('administration', 'view');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const settings = await query(`SELECT setting_key, setting_value, description FROM system_settings`);
    const settingsMap = {};
    for (const s of settings) {
      settingsMap[s.setting_key] = s.setting_value;
    }
    if (!settingsMap.currency_symbol) settingsMap.currency_symbol = 'Rs.';
    if (!settingsMap.base_currency) settingsMap.base_currency = 'PKR';
    return apiSuccess({ settings: settingsMap, raw: settings });
  } catch (err) {
    return apiError(err.message, 500);
  }
}

export async function POST(request) {
  const { authorized, user } = await authorize('administration', 'edit');
  if (!authorized) return apiError(user ? 'Access forbidden: insufficient permissions' : 'Unauthorized: please sign in', user ? 403 : 401);

  try {
    const { settings } = await request.json(); // { clinic_name: '...', currency_symbol: 'Rs.', ... }

    if (!settings || typeof settings !== 'object') {
      return apiError('Settings object is required', 400);
    }

    for (const [key, value] of Object.entries(settings)) {
      await query(
        `INSERT INTO system_settings (setting_key, setting_value)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
        [key, String(value)]
      );
    }

    await logAudit({
      userId: user.id,
      userName: user.username,
      action: 'SYSTEM_SETTINGS_UPDATE',
      module: 'administration',
      details: settings,
    });

    return apiSuccess(null, 'System settings updated successfully');
  } catch (err) {
    return apiError(err.message, 400);
  }
}
