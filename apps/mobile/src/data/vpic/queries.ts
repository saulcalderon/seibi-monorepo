import { useQuery } from '@tanstack/react-query';

import { parseResponse, RequestError } from '../errors';

import { vpicKeys } from './keys';
import { localModels, makeNames, makesResponse, modelNames, modelsResponse } from './schemas';

const BASE = 'https://vpic.nhtsa.dot.gov/api/vehicles';
const DAY_MS = 24 * 60 * 60_000;
/** A slow vPIC answer fails the query (and shows picker's error note) instead of hanging. */
const TIMEOUT_MS = 10_000;
/** vPIC's vehicle types that cover cars, pickups and SUVs. */
const VEHICLE_TYPES = ['car', 'truck', 'multipurpose passenger vehicle (mpv)'];

async function getJson(url: string, signal: AbortSignal): Promise<unknown> {
  // No AbortSignal.timeout on Hermes: an AbortController and a timer, both
  // chained to the query's own signal so react-query's cancellation wins too.
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timeout = setTimeout(abort, TIMEOUT_MS);
  signal.addEventListener('abort', abort, { once: true });
  let response: Response;
  try {
    response = await fetch(url, { signal: controller.signal });
  } catch {
    throw new RequestError('network');
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', abort);
  }
  if (!response.ok) throw new RequestError('unknown', response.status);
  return response.json().catch(() => null);
}

async function fetchMakes(signal: AbortSignal): Promise<string[]> {
  const lists = await Promise.all(
    VEHICLE_TYPES.map(async (type) =>
      parseResponse('vpic', makesResponse, await getJson(`${BASE}/GetMakesForVehicleType/${encodeURIComponent(type)}?format=json`, signal)),
    ),
  );
  return makeNames(lists);
}

/** Every year's models: the model is asked before the year. By vehicle type, so a make that also builds motorcycles lists only its cars. */
async function fetchModels(make: string, signal: AbortSignal): Promise<string[]> {
  const lists = await Promise.all(
    VEHICLE_TYPES.map(async (type) =>
      parseResponse('vpic', modelsResponse, await getJson(`${BASE}/GetModelsForMakeYear/make/${encodeURIComponent(make.trim())}/vehicletype/${encodeURIComponent(type)}?format=json`, signal)),
    ),
  );
  return modelNames({ Results: lists.flatMap((list) => list.Results) }, localModels(make));
}

/** Every brand for the Vehicle form, the popular ones included. Fetched once, kept a day. */
export function useMakes(enabled: boolean) {
  return useQuery({
    queryKey: vpicKeys.makes(),
    queryFn: ({ signal }) => fetchMakes(signal),
    enabled,
    staleTime: Infinity,
    gcTime: DAY_MS,
    retry: 1,
  });
}

/** A brand's models, once there is a brand. */
export function useModels(make: string) {
  return useQuery({
    queryKey: vpicKeys.models(make),
    queryFn: ({ signal }) => fetchModels(make, signal),
    enabled: make.trim().length > 1,
    staleTime: Infinity,
    gcTime: DAY_MS,
    retry: 1,
  });
}
