import { useTranslation } from 'react-i18next';

import type { VehicleView } from '@/data/garage/types';
import { carStatus, dueItems } from '@/reminders/due';
import { Text } from '@/ui/text';

/** How a car is, in two coloured words: «1 vencido», «Todo al día». */
export function CarStatus({ vehicle, testID }: { vehicle: VehicleView; testID?: string }) {
  const { t } = useTranslation();
  const { status, label } = carStatus(dueItems(vehicle), t);
  return (
    <Text testID={testID} step="subhead" weight={600} tone={status}>
      {label}
    </Text>
  );
}
