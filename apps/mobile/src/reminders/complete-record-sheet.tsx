import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import type { VehicleView } from '@/data/garage/types';
import { useGarage } from '@/data/garage/use-garage';
import { useActiveVehicle } from '@/data/preferences/store';
import { useProfile } from '@/data/profile/queries';
import { taskIcon } from '@/lib/task-icon';
import { Button } from '@/ui/button';
import { IconTile } from '@/ui/card';
import { FormLayout } from '@/ui/form';
import { SheetHeader } from '@/ui/sheet';
import { SheetRow } from '@/ui/sheet-row';
import { Text } from '@/ui/text';
import { Track } from '@/ui/track';
import { needsAnswer, recordProgress } from '@/vehicle-detail/detail-logic';

import { useTaskLabel } from './due-row';
import { LastDoneChips } from './last-done-chips';
import { SheetMessage, WithGarage } from './sheet-parts';

/**
 * «Completa tu ficha» (`/complete-record?vehicleId=`): what Seibi does not
 * know about a car yet, each in one tap. Answers save as they are given, so
 * closing it loses nothing.
 */
export function CompleteRecordSheet({ vehicleId }: { vehicleId?: string }) {
  const { t } = useTranslation();
  return (
    <WithGarage testID="record">
      {({ vehicles }) => <Pick vehicles={vehicles} vehicleId={vehicleId} gone={t('reminders.detail.gone')} />}
    </WithGarage>
  );
}

function Pick({ vehicles, vehicleId, gone }: { vehicles: VehicleView[]; vehicleId?: string; gone: string }) {
  const { active } = useActiveVehicle(vehicles);
  const vehicle = vehicles.find((v) => v.id === vehicleId) ?? active;
  if (vehicle) return <CompleteRecord vehicle={vehicle} />;
  return (
    <SheetMessage testID="record-gone">
      <Text tone="muted">{gone}</Text>
    </SheetMessage>
  );
}

function CompleteRecord({ vehicle }: { vehicle: VehicleView }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { tasks } = useGarage();
  const label = useTaskLabel(tasks, useProfile().data?.knowledgeLevel);
  // The questions as they were when the sheet opened: an answered one stays, so it can be changed.
  const [asked] = useState(() => vehicle.reminders.filter(needsAnswer).map((r) => r.taskCode));
  const progress = recordProgress(vehicle);
  const params = { vehicleId: vehicle.id };
  const facts = [
    vehicle.odometer == null ? ({ id: 'mileage', icon: 'mileage', go: () => router.push({ pathname: '/update-mileage', params }) } as const) : null,
    vehicle.usage == null ? ({ id: 'usage', icon: 'route', go: () => router.push({ pathname: '/weekly-usage', params }) } as const) : null,
    !vehicle.plate || !vehicle.color ? ({ id: vehicle.plate ? 'color' : 'plate', icon: 'vehicle', go: () => router.push(`/vehicle/${vehicle.id}/edit${vehicle.plate ? '' : '?field=plate'}`) } as const) : null,
  ].filter((f) => f !== null);
  return (
    <FormLayout testID="record-sheet" divider={false} footer={<Button testID="record-done" size="lg" block label={t('common.done')} onPress={() => router.back()} />}>
      <SheetHeader testID="record" title={t('record.title')} subtitle={t(asked.length > 0 ? 'record.when' : 'record.rest', { model: vehicle.model })} onClose={() => router.back()} />
      <View style={styles.progress} accessible accessibilityLabel={t('record.progress', { percent: progress })}>
        <Track value={progress / 100} />
        <Text testID="record-percent" step="subhead" weight={500} tone="muted" numeric>
          {t('feedback.percent', { pct: progress })}
        </Text>
      </View>
      {facts.length > 0 ? (
        <View style={styles.facts}>
          {facts.map((fact) => (
            <SheetRow key={fact.id} testID={`record-${fact.id}`} icon={fact.icon} title={t(`record.facts.${fact.id}`)} onPress={fact.go} />
          ))}
        </View>
      ) : null}
      {asked.map((code) => (
        <View key={code} style={styles.task} testID={`record-task-${code}`}>
          <View style={styles.taskHead}>
            <IconTile icon={taskIcon(code)} />
            <Text step="title3" family="display" style={styles.shrink}>
              {label(code)}
            </Text>
          </View>
          <LastDoneChips vehicle={vehicle} codes={[code]} />
        </View>
      ))}
      {facts.length === 0 && asked.length === 0 ? <Text tone="muted">{t('record.complete')}</Text> : null}
    </FormLayout>
  );
}

const styles = StyleSheet.create((theme) => ({
  shrink: {
    flexShrink: 1,
  },
  progress: {
    gap: theme.space[1.5],
  },
  facts: {
    gap: theme.space[2],
  },
  task: {
    gap: theme.space[3],
    paddingVertical: theme.space[1],
  },
  taskHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
  },
}));
