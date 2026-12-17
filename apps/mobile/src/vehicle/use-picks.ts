import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import { awaitPick, forgetPick, type PickKind } from './picker-channel';

/**
 * Opens the make and model lists and hears back from them. `route` is the
 * list inside the stack the form lives in. A choice made after the form is
 * gone reaches nobody.
 */
export function usePicks(route: '/vehicle/pick' | '/onboarding/pick', onPick: (kind: PickKind, value: string) => void) {
  const router = useRouter();
  const waiting = useRef(new Map<PickKind, (value: string) => void>());
  useEffect(() => {
    const picks = waiting.current;
    return () => {
      for (const [kind, heard] of picks) forgetPick(kind, heard);
      picks.clear();
    };
  }, []);

  return (kind: PickKind, current: { brand: string; model: string }) => {
    const heard = (value: string) => onPick(kind, value);
    waiting.current.set(kind, heard);
    awaitPick(kind, heard);
    router.push({ pathname: route, params: { kind, value: current[kind], brand: current.brand } });
  };
}
