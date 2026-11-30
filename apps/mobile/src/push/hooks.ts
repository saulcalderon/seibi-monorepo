import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { errorMessage } from '@/data/errors';
import { useProfile, useUpdateProfile } from '@/data/profile/queries';
import { useUserId } from '@/data/user';
import { notify } from '@/ui/toast';

import { push } from './device';
import { pushKeys } from './keys';
import { notificationTarget, type PermissionAnswer } from './push-logic';

/** What the phone says about notifications; read again each time Seibi comes back to the foreground. */
export function usePushPermission() {
  return useQuery<PermissionAnswer>({
    queryKey: pushKeys.permission,
    queryFn: async () => {
      const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
      return { granted, canAskAgain };
    },
    staleTime: 0,
  });
}

/**
 * Turning push on and off, for Avisos' card and Perfil's switch. `enable`
 * shows the system prompt when the phone still can, registers this phone and
 * saves `notifications_enabled`; true once all of it landed. `disable` takes
 * this phone off the account and turns Reminders off (as the PWA, for every
 * device). A failure shows its message and answers false.
 */
export function usePushSwitch() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const update = useUpdateProfile();
  const [busy, setBusy] = useState(false);

  async function run(change: () => Promise<boolean>): Promise<boolean> {
    setBusy(true);
    try {
      return await change();
    } catch (error) {
      notify.error(errorMessage(error, t));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return {
    busy,
    enable: () =>
      run(async () => {
        try {
          if (!(await push.enable())) return false;
        } finally {
          // The prompt may have changed what the phone allows.
          await queryClient.invalidateQueries({ queryKey: pushKeys.permission });
        }
        await update.mutateAsync({ notificationsEnabled: true });
        return true;
      }),
    disable: () =>
      run(async () => {
        await push.unregister();
        await update.mutateAsync({ notificationsEnabled: false });
        return true;
      }),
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
