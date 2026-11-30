import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { kvStore } from '@/auth/device';
import i18n from '@/i18n';
import { supabase } from '@/lib/supabase';

import { createPushTokens } from './tokens';

// The native side of push: this phone's token in `push_tokens`. The screens
// use the hooks in ./hooks.ts; sign-out uses `unregisterPush`.

/** The Android channel reminders-daily sends on (supabase/functions/reminders-daily/notification.ts). */
export const REMINDERS_CHANNEL = 'reminders';

// A Reminder that lands while Seibi is open still shows as a banner.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function setupChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(REMINDERS_CHANNEL, {
    name: i18n.t('push.channel'),
    importance: AndroidImportance.DEFAULT,
  });
}

export const push = createPushTokens({
  platform: Platform.OS === 'android' ? 'android' : 'ios',
  deviceName: Device.deviceName ?? Device.modelName ?? null,
  projectId: Constants.expoConfig?.extra?.eas?.projectId,
  notifications: Notifications,
  setupChannel,
  server: {
    async register(token, platform, deviceName) {
      const { error } = await supabase.rpc('register_push_token', {
        p_token: token,
        p_platform: platform,
        ...(deviceName ? { p_device_name: deviceName } : {}),
      });
      if (error) throw error;
    },
    async remove(token) {
      const { error } = await supabase.from('push_tokens').delete().eq('token', token);
      if (error) throw error;
    },
  },
  store: kvStore,
});

/** Runs before the session ends (src/auth/session.ts → signOut). */
export const unregisterPush = push.unregister;
