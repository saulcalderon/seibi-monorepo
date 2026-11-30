import { userDataKey } from '@/auth/sign-out';
import type { DataStore } from '@/auth/encrypted-storage';

import type { PermissionAnswer } from './push-logic';

export type Permission = PermissionAnswer;

/**
 * This phone's Expo push token, as last registered. Under `user.`, so every
 * sign-out wipe forgets it (src/auth/sign-out.ts).
 */
export const PUSH_TOKEN_KEY = userDataKey('push-token');

type Deps = {
  platform: 'ios' | 'android';
  /** The phone's name, for support (expo-device). */
  deviceName: string | null;
  /** The EAS project id (app.config.ts → extra.eas.projectId): Expo issues tokens per project. */
  projectId: string | undefined;
  /** The parts of expo-notifications this needs. */
  notifications: {
    getPermissionsAsync(): Promise<Permission>;
    requestPermissionsAsync(): Promise<Permission>;
    getExpoPushTokenAsync(options: { projectId: string }): Promise<{ data: string }>;
  };
  /** Android shows its prompt only once a channel exists; a no-op on iOS. */
  setupChannel(): Promise<unknown>;
  /** `push_tokens` for the signed-in person (RLS). */
  server: {
    register(token: string, platform: 'ios' | 'android', deviceName: string | null): Promise<void>;
    remove(token: string): Promise<void>;
  };
  store: Pick<DataStore, 'getItem' | 'setItem' | 'removeItem'>;
};

/**
 * Registers this phone for Reminders and takes it off again. Only `enable`
 * shows the system prompt, and only when the person asked for push (Avisos'
 * card, Perfil's switch), never at launch.
 */
export function createPushTokens(deps: Deps) {
  async function register() {
    if (!deps.projectId) throw new Error('push: no EAS project id in the app config');
    const { data: token } = await deps.notifications.getExpoPushTokenAsync({ projectId: deps.projectId });
    const previous = await deps.store.getItem(PUSH_TOKEN_KEY);
    await deps.server.register(token, deps.platform, deps.deviceName);
    await deps.store.setItem(PUSH_TOKEN_KEY, token);
    // The phone was given a new token: the old row would only collect errors.
    if (previous && previous !== token) await deps.server.remove(previous).catch(() => undefined);
  }

  return {
    /** Asks for permission when the phone still can, then registers. True when push is on. */
    async enable(): Promise<boolean> {
      await deps.setupChannel();
      let permission = await deps.notifications.getPermissionsAsync();
      if (!permission.granted && permission.canAskAgain) permission = await deps.notifications.requestPermissionsAsync();
      if (!permission.granted) return false;
      await register();
      return true;
    },

    /** After sign-in and on launch: registers again when the phone already allows push. Never asks. */
    async sync(): Promise<void> {
      const permission = await deps.notifications.getPermissionsAsync();
      if (!permission.granted) return;
      await deps.setupChannel();
      await register();
    },

    /**
     * Takes this phone off the person's account. Runs before the session
     * ends (RLS needs it). The phone forgets its token even when the server
     * cannot be reached; the error is still thrown.
     */
    async unregister(): Promise<void> {
      const token = await deps.store.getItem(PUSH_TOKEN_KEY);
      if (!token) return;
      try {
        await deps.server.remove(token);
      } finally {
        await deps.store.removeItem(PUSH_TOKEN_KEY);
      }
    },
  };
}

export type PushTokens = ReturnType<typeof createPushTokens>;
