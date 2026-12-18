import { getLocales } from 'expo-localization';

import type { Country } from './countries';

/** Where a new person most likely is, from the phone's region. They can change it. */
export function deviceCountry(): Country {
  return getLocales()[0]?.regionCode === 'US' ? 'US' : 'SV';
}
