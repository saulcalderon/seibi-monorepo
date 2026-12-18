import { describe, expect, it } from 'vitest';

import { canContinueCity, canContinueName, firstRunStatus, initialName, nextStep, recentChanges, stepPosition, stepsFor } from './flow';

describe('firstRunStatus', () => {
  it('waits while the signed-in profile is loading', () => {
    expect(firstRunStatus({ signedIn: true, profile: undefined, failed: false })).toBe('unknown');
  });

  it('opens the questions until Onboarding is finished, and Inicio after', () => {
    expect(firstRunStatus({ signedIn: true, profile: { onboardedAt: null }, failed: false })).toBe('due');
    expect(firstRunStatus({ signedIn: true, profile: { onboardedAt: '2026-11-02T01:02:21Z' }, failed: false })).toBe('done');
  });

  it('opens Inicio when the profile cannot load (Inicio shows its own error)', () => {
    expect(firstRunStatus({ signedIn: true, profile: undefined, failed: true })).toBe('done');
  });

  it('has nothing to decide while signed out', () => {
    expect(firstRunStatus({ signedIn: false, profile: undefined, failed: false })).toBe('done');
  });
});

describe('the steps', () => {
  it('asks eleven with a car', () => {
    expect(stepPosition('name', true)).toEqual({ index: 0, count: 11 });
    expect(nextStep('car', true)).toBe('paint');
    expect(nextStep('notifications', true)).toBeNull();
  });

  it('skips what is about the car when it is added later', () => {
    expect(stepsFor(false)).toEqual(['name', 'goals', 'car', 'level', 'city', 'notifications']);
    expect(nextStep('car', false)).toBe('level');
    expect(stepPosition('level', false)).toEqual({ index: 3, count: 6 });
  });
});

describe('the name and the city', () => {
  it("starts from the saved name, else the first word of the account's full name", () => {
    expect(initialName('Ana', 'Ana Pérez')).toBe('Ana');
    expect(initialName(null, 'Saúl Calderón')).toBe('Saúl');
    expect(initialName(null, null)).toBe('');
  });

  it('needs a name that is not blank', () => {
    expect(canContinueName('  ')).toBe(false);
    expect(canContinueName(' Ana ')).toBe(true);
  });

  it('needs a city of two letters or more', () => {
    expect(canContinueCity(' S ')).toBe(false);
    expect(canContinueCity('SA')).toBe(true);
  });
});

describe('recentChanges', () => {
  it('settles every task an answer stands for', () => {
    expect(recentChanges([], ['oil', 'battery'])).toEqual({ done: ['engine_oil', 'oil_filter', 'battery'], unknown: [] });
  });

  it('takes back an answer saved before', () => {
    expect(recentChanges(['oil', 'battery'], ['battery'])).toEqual({ done: ['battery'], unknown: ['engine_oil', 'oil_filter'] });
  });
});
