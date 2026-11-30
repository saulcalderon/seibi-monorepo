import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';

import { useProfile } from '@/data/profile/queries';
import { useUserId } from '@/data/user';

import { push } from './device';
import { notificationTarget, type PermissionAnswer } from './push-logic';

const permissionKey = ['push-permission'] as const;

/** What the phone says about notifications; read again each time Seibi comes back to the foreground. */
export function usePushPermission() {
  return useQuery<PermissionAnswer>({
    queryKey: permissionKey,
    queryFn: async () => {
      const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
      return { granted, canAskAgain };
    },
    staleTime: 0,
  });
}

/**
 * Turning push on and off from Avisos' card and Perfil's switch. `enable`
 * shows the system prompt when the phone still can; true once this phone
 * is registered. `disable` takes it off the account.
 */
export function usePushControls() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: permissionKey });
  return {
    enable: async () => {
      try {
        return await push.enable();
      } finally {
        await refresh();
      }
    },
    disable: () => push.unregister(),
  };
}

/**
 * Signed in, with push allowed and Reminders on: registers this phone's
 * token once per person and launch (it can change; the row's `updated_at`
 * says the phone is alive). Never shows the prompt.
 */
export function usePushSync() {
  const userId = useUserId();
  const permission = usePushPermission().data;
  const enabled = useProfile().data?.notificationsEnabled;
  const synced = useRef<string | null>(null);
  useEffect(() => {
    if (!userId || !permission?.granted || enabled !== true || synced.current === userId) return;
    synced.current = userId;
    push.sync().catch((error: unknown) => {
      synced.current = null;
      console.warn('push sync failed', error);
    });
  }, [userId, permission?.granted, enabled]);
}

/** Notifications already opened, so a remount of the signed-in group does not open one twice. */
const opened = new Set<string>();

/**
 * A tapped notification opens its Vehicle. Also the one that launched the
 * app: the signed-in group mounts after the session and profile are read,
 * and then reads the last response.
 */
export function useNotificationTaps() {
  const router = useRouter();
  useEffect(() => {
    function open(response: Notifications.NotificationResponse | null) {
      if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
      const id = response.notification.request.identifier;
      if (opened.has(id)) return;
      opened.add(id);
      Notifications.clearLastNotificationResponse();
      const target = notificationTarget(response.notification.request.content.data);
      if (target) router.push(target as Href);
    }
    open(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, [router]);
}
