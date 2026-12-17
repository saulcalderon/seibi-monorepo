import type { TFunction } from 'i18next';

import type { ServiceRecord } from '@/data/garage/types';

/**
 * A Service in a few words: what was done, oil and its filter as one thing,
 * two things at most and how many more («Frenos y Llantas, y 2 más»).
 */
export function serviceTitle(service: Pick<ServiceRecord, 'items'>, label: (code: string) => string, t: TFunction): string {
  const codes = new Set(service.items.map((i) => i.taskCode));
  const both = codes.has('engine_oil') && codes.has('oil_filter');
  const names = service.items
    .filter((i) => !(both && i.taskCode === 'oil_filter'))
    .map((i) => (both && i.taskCode === 'engine_oil' ? t('due.oilAndFilter') : i.taskCode ? label(i.taskCode) : i.name));
  if (names.length === 0) return t('service.untitled');
  if (names.length === 1) return names[0];
  const two = t('service.two', { first: names[0], second: lowerFirst(names[1]) });
  return names.length === 2 ? two : t('service.more', { two, count: names.length - 2 });
}

/** «alineación y balanceo» in the middle of a line; «ABS» and «A/C» stay as they are. */
const lowerFirst = (name: string) => (/^\p{Lu}\p{Ll}/u.test(name) ? name[0].toLowerCase() + name.slice(1) : name);
