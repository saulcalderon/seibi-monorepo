import type { DataStore, EncryptedStorage } from './encrypted-storage';

/**
 * kv-store keys that belong to the signed-in person start with this prefix
 * (the active Vehicle, intro done…). Sign-out deletes them all. Settings of
 * the phone itself, such as the theme or the language, use other keys and
 * stay.
 */
export const USER_DATA_PREFIX = 'user.';

export function userDataKey(name: string): string {
  return USER_DATA_PREFIX + name;
}

type DeviceDeps = {
  session: Pick<EncryptedStorage, 'clear'>;
  data: Pick<DataStore, 'getAllKeys' | 'removeItem'>;
  /** Each provider's own sign-out (Google remembers the last account). Failures are ignored. */
  providers: (() => Promise<unknown>)[];
  /** In-memory caches that hold the person's data (the query cache). Cleared first. */
  caches?: { clear(): void }[];
};

/**
 * Deletes everything of the person on the device: the in-memory caches, the
 * session entries and their key, every `user.` key, the providers'
 * remembered accounts. Safe to run twice; it also runs when Supabase signs
 * out on its own (a revoked refresh token).
 */
export function createDeviceWipe(deps: DeviceDeps): () => Promise<void> {
  return async function wipeDevice() {
    deps.caches?.forEach((cache) => cache.clear());
    const names = await deps.data.getAllKeys();
    await Promise.all([
      deps.session.clear(),
      ...names.filter((name) => name.startsWith(USER_DATA_PREFIX)).map((name) => deps.data.removeItem(name)),
      ...deps.providers.map((providerSignOut) => providerSignOut().catch(() => undefined)),
    ]);
  };
}

/** How long sign-out waits for `beforeSignOut` before going on without it. */
const BEFORE_SIGN_OUT_MS = 5_000;

/**
 * The one way to sign out: it ends this session on the server when it can,
 * and always leaves nothing of the person on the device.
 */
export function createSignOut(
  deps: DeviceDeps & {
    /** `supabase.auth`. */
    auth: { signOut(options: { scope: 'local' }): Promise<{ error: unknown }> };
    /**
     * Server clean-up that needs the session, such as taking this phone's
     * push token off the account (RLS). Run first; a failure or a wait past
     * 5 s never stops the sign-out.
     */
    beforeSignOut?: (() => Promise<unknown>)[];
  },
): () => Promise<void> {
  const wipeDevice = createDeviceWipe(deps);
  return async function signOut() {
    const cleanUps = (deps.beforeSignOut ?? []).map((run) => Promise.resolve().then(run).catch(() => undefined));
    let stopWaiting = () => {};
    await Promise.race([
      Promise.all(cleanUps),
      new Promise((resolve) => {
        const timer = setTimeout(resolve, BEFORE_SIGN_OUT_MS);
        stopWaiting = () => clearTimeout(timer);
      }),
    ]);
    stopWaiting();
    // `local` revokes only this phone's session; the PWA and other phones stay signed in.
    const { error } = await deps.auth.signOut({ scope: 'local' });
    await wipeDevice();
    // If the first call failed before Supabase dropped its session, the
    // device is clean now, so this call only tells the app (SIGNED_OUT).
    if (error) await deps.auth.signOut({ scope: 'local' });
  };
}
