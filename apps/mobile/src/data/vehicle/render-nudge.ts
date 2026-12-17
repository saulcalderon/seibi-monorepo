import { useEffect, useRef } from 'react';

import type { VehicleView } from '../garage/types';

import { requestRender } from './mutations';

/** How often to call `vehicle-render` again while an image is being made (ARCHITECTURE.md → Model renders). */
const NUDGE_MS = 20_000;

/**
 * Keeps every Vehicle's image coming. One with no image yet (or only an old
 * poster) asks for it once per launch; while it is being made, the app calls
 * `vehicle-render` every 20 s, which restarts a drawing whose worker was cut
 * off. The tabs mount it once, with the garage's Vehicles.
 */
export function useRenderNudge(vehicles: readonly VehicleView[], onAsked: () => void) {
  const asked = useRef(new Set<string>());
  const missing = vehicles.filter((v) => !v.render?.posterUrl && !v.render?.generating).map((v) => v.id);
  const missingIds = missing.join(',');
  const generatingIds = vehicles
    .filter((v) => v.render?.generating)
    .map((v) => v.id)
    .join(',');

  useEffect(() => {
    const ids = missingIds.split(',').filter((id) => id && !asked.current.has(id));
    if (ids.length === 0) return;
    ids.forEach((id) => asked.current.add(id));
    void Promise.allSettled(ids.map(requestRender)).then(onAsked);
  }, [missingIds, onAsked]);

  useEffect(() => {
    if (!generatingIds) return;
    const timer = setInterval(() => {
      for (const vehicleId of generatingIds.split(',')) void requestRender(vehicleId).catch(() => undefined);
    }, NUDGE_MS);
    return () => clearInterval(timer);
  }, [generatingIds]);
}
