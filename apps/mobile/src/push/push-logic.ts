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
 * Where a tapped notification opens, from the data reminders-daily puts in
 * it: the Reminder it is about, Avisos when it told several, or the Vehicle
 * inside Mi flota as any link to one. A notification without a Vehicle
 * opens nothing: the app stays where it was.
 */
export function notificationTarget(data: unknown): string | null {
  const { vehicleId, task, reminder, screen } = (data ?? {}) as { vehicleId?: unknown; task?: unknown; reminder?: unknown; screen?: unknown };
  if (typeof vehicleId !== 'string' || !UUID.test(vehicleId)) return null;
  if (screen === 'avisos') return '/reminders';
  if (typeof task === 'string' && TASK.test(task)) return `/reminder?vehicleId=${vehicleId}&task=${task}`;
  if (typeof reminder === 'string' && UUID.test(reminder)) return `/reminder?vehicleId=${vehicleId}&manual=${reminder}`;
  return vehicleLinkTarget(`/vehicle/${vehicleId}`);
}

/** A Maintenance task's code in the catalog: `engine_oil`. */
const TASK = /^[a-z][a-z0-9_]*$/;
