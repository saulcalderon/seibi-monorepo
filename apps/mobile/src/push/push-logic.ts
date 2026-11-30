import { vehicleLinkTarget } from '@/shell/links';

/** What the phone says about notifications (expo-notifications' permission answer). */
export type PermissionAnswer = { granted: boolean; canAskAgain: boolean };

/**
 * Push on this phone, for Perfil's switch:
 * - `on`: the phone allows it and the person wants Reminders (`profiles.notifications_enabled`);
 * - `off`: the phone allows it, the person turned Reminders off;
 * - `ask`: the phone can still show its prompt;
 * - `blocked`: the phone was told no and will not ask again; only Settings turns it on;
 * - `unknown`: the phone has not answered yet.
 */
export type PushStatus = 'on' | 'off' | 'ask' | 'blocked' | 'unknown';

export function pushStatus(permission: PermissionAnswer | undefined, notificationsEnabled: boolean): PushStatus {
  if (!permission) return 'unknown';
  if (permission.granted) return notificationsEnabled ? 'on' : 'off';
  return permission.canAskAgain ? 'ask' : 'blocked';
}

/**
 * Avisos' «Recibe los avisos en tu teléfono»: as the PWA's banner, only
 * while the prompt can still be shown, and never once the person turned
 * Reminders off. A loading profile does not hide it.
 */
export function showPushCard(permission: PermissionAnswer | undefined, notificationsEnabled: boolean | undefined): boolean {
  if (notificationsEnabled === false) return false;
  return pushStatus(permission, true) === 'ask';
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Where a tapped notification opens: the Vehicle in its `data.vehicleId`
 * (set by reminders-daily), inside Mi flota as any link to a Vehicle. A
 * notification without one opens nothing: the app stays where it was.
 */
export function notificationTarget(data: unknown): string | null {
  const vehicleId = (data as { vehicleId?: unknown } | null | undefined)?.vehicleId;
  if (typeof vehicleId !== 'string' || !UUID.test(vehicleId)) return null;
  return vehicleLinkTarget(`/vehicle/${vehicleId}`);
}
