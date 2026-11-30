import { describe, expect, it, vi } from 'vitest';

import { memoryData } from '@/auth/test-doubles';

import type { PermissionAnswer as Permission } from './push-logic';
import { createPushTokens, PUSH_TOKEN_KEY } from './tokens';

const TOKEN = 'ExponentPushToken[phone-1]';

function fakePhone(start: Permission, answer: Permission = start) {
  let permission = start;
  return {
    asked: 0,
    tokenRequests: [] as unknown[],
    async getPermissionsAsync() {
      return permission;
    },
    async requestPermissionsAsync() {
      this.asked++;
      permission = answer;
      return permission;
    },
    async getExpoPushTokenAsync(options: { projectId: string }) {
      this.tokenRequests.push(options);
      return { data: TOKEN };
    },
  };
}

function fakeServer() {
  const rows = new Map<string, { platform: string; deviceName: string | null }>();
  return {
    rows,
    register: vi.fn(async (token: string, platform: 'ios' | 'android', deviceName: string | null) => {
      rows.set(token, { platform, deviceName });
    }),
    remove: vi.fn(async (token: string) => {
      rows.delete(token);
    }),
  };
}

const undetermined: Permission = { granted: false, canAskAgain: true };
const granted: Permission = { granted: true, canAskAgain: true };
const denied: Permission = { granted: false, canAskAgain: false };

function setup(phone: ReturnType<typeof fakePhone>, store = memoryData({})) {
  const server = fakeServer();
  const setupChannel = vi.fn(async () => undefined);
  const push = createPushTokens({
    platform: 'ios',
    deviceName: 'iPhone de Ana',
    projectId: 'eas-project',
    notifications: phone,
    setupChannel,
    server,
    store,
  });
  return { push, server, store, setupChannel };
}

describe('enable', () => {
  it('asks the phone, then registers its token for the signed-in person', async () => {
    const phone = fakePhone(undetermined, granted);
    const { push, server, store, setupChannel } = setup(phone);

    expect(await push.enable()).toBe(true);

    expect(phone.asked).toBe(1);
    expect(setupChannel).toHaveBeenCalled();
    expect(phone.tokenRequests).toEqual([{ projectId: 'eas-project' }]);
    expect(server.rows.get(TOKEN)).toEqual({ platform: 'ios', deviceName: 'iPhone de Ana' });
    expect(await store.getItem(PUSH_TOKEN_KEY)).toBe(TOKEN);
  });

  it('registers nothing when the person says no', async () => {
    const phone = fakePhone(undetermined, denied);
    const { push, server, store } = setup(phone);

    expect(await push.enable()).toBe(false);

    expect(server.register).not.toHaveBeenCalled();
    expect(await store.getItem(PUSH_TOKEN_KEY)).toBeNull();
  });

  it('does not ask again once the phone has said no for good', async () => {
    const phone = fakePhone(denied);
    const { push } = setup(phone);

    expect(await push.enable()).toBe(false);
    expect(phone.asked).toBe(0);
  });

  it('does not ask when the phone already allows it', async () => {
    const phone = fakePhone(granted);
    const { push, server } = setup(phone);

    expect(await push.enable()).toBe(true);
    expect(phone.asked).toBe(0);
    expect(server.rows.has(TOKEN)).toBe(true);
  });
});

describe('sync', () => {
  it('registers the token without asking when the phone already allows it', async () => {
    const phone = fakePhone(granted);
    const { push, server } = setup(phone);

    await push.sync();

    expect(phone.asked).toBe(0);
    expect(server.rows.has(TOKEN)).toBe(true);
  });

  it('never asks: without permission it does nothing', async () => {
    const phone = fakePhone(undetermined, granted);
    const { push, server } = setup(phone);

    await push.sync();

    expect(phone.asked).toBe(0);
    expect(server.register).not.toHaveBeenCalled();
  });

  it('drops the old token when the phone was given a new one', async () => {
    const store = memoryData({ [PUSH_TOKEN_KEY]: 'ExponentPushToken[old]' });
    const { push, server } = setup(fakePhone(granted), store);
    server.rows.set('ExponentPushToken[old]', { platform: 'ios', deviceName: null });

    await push.sync();

    expect([...server.rows.keys()]).toEqual([TOKEN]);
  });
});

describe('unregister', () => {
  it("deletes this phone's token on the server and on the phone", async () => {
    const { push, server, store } = setup(fakePhone(granted));
    await push.enable();

    await push.unregister();

    expect(server.rows.size).toBe(0);
    expect(await store.getItem(PUSH_TOKEN_KEY)).toBeNull();
  });

  it('does nothing when this phone never registered', async () => {
    const { push, server } = setup(fakePhone(undetermined));

    await push.unregister();

    expect(server.remove).not.toHaveBeenCalled();
  });

  it('forgets the token on the phone even when the server cannot be reached', async () => {
    const { push, server, store } = setup(fakePhone(granted));
    await push.enable();
    server.remove.mockRejectedValueOnce(new Error('Network request failed'));

    await expect(push.unregister()).rejects.toThrow('Network request failed');

    expect(await store.getItem(PUSH_TOKEN_KEY)).toBeNull();
  });
});
