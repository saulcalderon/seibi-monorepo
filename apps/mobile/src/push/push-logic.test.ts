import { describe, expect, it } from 'vitest';

import { notificationTarget, pushStatus, showPushCard } from './push-logic';

const VEHICLE = '0b6f0d7e-1111-4c3b-9a55-000000000001';

const granted = { granted: true, canAskAgain: true };
const undetermined = { granted: false, canAskAgain: true };
const blocked = { granted: false, canAskAgain: false };

describe('notificationTarget', () => {
  it('opens the Vehicle the notification names, inside Mi flota', () => {
    expect(notificationTarget({ vehicleId: VEHICLE })).toBe(`/(app)/(tabs)/(fleet)/vehicle/${VEHICLE}`);
  });

  it('opens the one Reminder it is about, and Avisos when there are several', () => {
    expect(notificationTarget({ vehicleId: VEHICLE, task: 'engine_oil' })).toBe(`/reminder?vehicleId=${VEHICLE}&task=engine_oil`);
    expect(notificationTarget({ vehicleId: VEHICLE, reminder: VEHICLE })).toBe(`/reminder?vehicleId=${VEHICLE}&manual=${VEHICLE}`);
    expect(notificationTarget({ vehicleId: VEHICLE, screen: 'avisos' })).toBe('/reminders');
    expect(notificationTarget({ vehicleId: VEHICLE, task: '../profile' })).toBe(`/(app)/(tabs)/(fleet)/vehicle/${VEHICLE}`);
  });

  it('opens nothing for a notification without a Vehicle, or with something else in its place', () => {
    expect(notificationTarget({})).toBeNull();
    expect(notificationTarget(undefined)).toBeNull();
    expect(notificationTarget({ vehicleId: 42 })).toBeNull();
    expect(notificationTarget({ vehicleId: 'new' })).toBeNull();
    expect(notificationTarget({ vehicleId: '../profile' })).toBeNull();
    expect(notificationTarget({ vehicleId: `${VEHICLE}/edit` })).toBeNull();
  });
});

describe('pushStatus', () => {
  it('is on when the phone allows it and the person wants Reminders', () => {
    expect(pushStatus(granted, true)).toBe('on');
  });

  it('is off when the person turned Reminders off, even with the phone allowing it', () => {
    expect(pushStatus(granted, false)).toBe('off');
  });

  it('can still be asked for while the phone has not been told no for good', () => {
    expect(pushStatus(undetermined, true)).toBe('ask');
    expect(pushStatus(undetermined, false)).toBe('ask');
  });

  it('is blocked once the phone will not ask again (only Settings can turn it on)', () => {
    expect(pushStatus(blocked, true)).toBe('blocked');
  });

  it('is unknown until the phone has answered', () => {
    expect(pushStatus(undefined, true)).toBe('unknown');
  });
});

describe('showPushCard', () => {
  it('shows while the permission can still be asked for', () => {
    expect(showPushCard(undetermined, true)).toBe(true);
    // The profile is still loading: the PWA shows the card then too.
    expect(showPushCard(undetermined, undefined)).toBe(true);
  });

  it('hides once allowed, once blocked, before the phone answers, and when Reminders are turned off', () => {
    expect(showPushCard(granted, true)).toBe(false);
    expect(showPushCard(blocked, true)).toBe(false);
    expect(showPushCard(undefined, true)).toBe(false);
    expect(showPushCard(undetermined, false)).toBe(false);
  });
});
