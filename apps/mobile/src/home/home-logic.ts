import type { MileagePrompt } from '@seibi/maintenance-engine/mileage-prompt';
import type { TFunction } from 'i18next';

import { relativeDays } from '@/lib/format';

/** The line under the odometer when Seibi wants a new reading; null when it doesn't. */
export function mileageHint(prompt: MileagePrompt, t: TFunction): string | null {
  if (!prompt.due) return null;
  if (prompt.reason === 'no_readings') return t('home.mileage.hintNoReadings');
  if (prompt.reason === 'no_usage') return t('home.mileage.hintNoUsage');
  return t('home.mileage.hintStale', { when: relativeDays(-(prompt.daysSinceLast ?? 0), t) });
}
