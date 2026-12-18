import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { withdrawnDaysLeft } from '@/data/garage/derive';
import type { VehicleView } from '@/data/garage/types';
import { formatNumber, measureLabel, vehicleName } from '@/lib/format';
import { carStatus, dueItems, ringItems } from '@/reminders/due';
import { sky } from '@/theme/scene';
import { Button, IconButton } from '@/ui/button';
import { Card } from '@/ui/card';
import { Icon } from '@/ui/icon';
import { PressScale, usePressed } from '@/ui/press';
import { Text } from '@/ui/text';

import { CarImage } from './car-image';
import { CarStage } from './car-stage';
import { CarStatus } from './car-status';
import { EMPTY_SEGMENTS } from './platform';
import { useRestoreWithToast } from './use-withdraw';

const ROW_CAR = 112;
const WITHDRAWN_CAR = 84;

interface CarCardProps {
  vehicle: VehicleView;
  onPress: () => void;
  testID: string;
}

/** Year and Plate, and everything a card says as one sentence. */
function useCarWords(vehicle: VehicleView) {
  const { t } = useTranslation();
  const name = vehicleName(vehicle);
  const details = [vehicle.year, vehicle.plate].filter(Boolean).join(' · ');
  const reading = vehicle.odometer == null ? null : `${formatNumber(vehicle.odometer)} ${measureLabel(vehicle.measure)}`;
  const spoken = [name, details, reading ?? t('fleet.card.noOdometer'), carStatus(dueItems(vehicle), t).label].join(', ');
  return { name, details, spoken };
}

function Reading({ vehicle, step }: { vehicle: VehicleView; step: 'title1' | 'headline' }) {
  if (vehicle.odometer == null) return null;
  return (
    <Text step={step} family="display" numeric style={styles.reading}>
      {formatNumber(vehicle.odometer)}
      <Text step="subhead" weight={500} tone="muted">
        {` ${measureLabel(vehicle.measure)}`}
      </Text>
    </Text>
  );
}

/** The car Inicio shows, on its platform. */
export function ActiveCarCard({ vehicle, width, onPress, testID }: CarCardProps & { width: number }) {
  const { theme } = useUnistyles();
  const { pressed, pressHandlers } = usePressed();
  const { name, details, spoken } = useCarWords(vehicle);
  const ring = ringItems(dueItems(vehicle));
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={spoken} onPress={onPress} {...pressHandlers}>
      <PressScale pressed={pressed}>
        <Card style={styles.active}>
          <View style={[styles.stage, { backgroundImage: sky(theme.scene, vehicle.color ?? 'white', 0.9) }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <CarStage vehicle={vehicle} segments={ring.length > 0 ? ring.map((i) => i.status) : EMPTY_SEGMENTS} width={width} />
          </View>
          <View style={styles.activeWords}>
            <View style={styles.grow}>
              <Text step="title2" family="display">
                {name}
              </Text>
              <Text step="subhead" tone="muted">
                {details}
              </Text>
              <CarStatus vehicle={vehicle} testID={`${testID}-health`} />
            </View>
            <Reading vehicle={vehicle} step="title1" />
          </View>
        </Card>
      </PressScale>
    </Pressable>
  );
}

/** Any other car, in a row. */
export function CarRow({ vehicle, onPress, testID }: CarCardProps) {
  const { pressed, pressHandlers } = usePressed();
  const { name, details, spoken } = useCarWords(vehicle);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={spoken} onPress={onPress} {...pressHandlers}>
      <PressScale pressed={pressed}>
        <Card style={styles.row}>
          <CarImage vehicle={vehicle} width={ROW_CAR} decorative />
          <View style={styles.grow}>
            <Text step="headline" weight={600}>
              {name}
            </Text>
            <Text step="subhead" tone="muted">
              {details}
            </Text>
            <View style={styles.rowFoot}>
              <CarStatus vehicle={vehicle} testID={`${testID}-health`} />
              <Reading vehicle={vehicle} step="headline" />
            </View>
          </View>
        </Card>
      </PressScale>
    </Pressable>
  );
}

/** With one car: an empty platform where the next one goes. */
export function AddCarStage({ width, onPress }: { width: number; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.add}>
      <CarStage vehicle={null} segments={EMPTY_SEGMENTS} width={width}>
        <View style={styles.addButton}>
          <IconButton testID="fleet-add-second" icon="add" variant="secondary" label={t('fleet.add')} onPress={onPress} />
        </View>
      </CarStage>
      <Text step="subhead" tone="muted" align="center">
        {t('fleet.second')}
      </Text>
    </View>
  );
}

/** Cars withdrawn in the last 30 days: when each goes for good, and «Restaurar». The latest first. */
export function WithdrawnVehicles({ vehicles, open, onToggle }: { vehicles: VehicleView[]; open: boolean; onToggle: () => void }) {
  const { t } = useTranslation();
  const restore = useRestoreWithToast();
  if (vehicles.length === 0) return null;
  const latestFirst = [...vehicles].sort((a, b) => (b.withdrawnAt ?? '').localeCompare(a.withdrawnAt ?? ''));
  return (
    <View style={styles.withdrawn}>
      <Pressable testID="fleet-withdrawn-toggle" accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onToggle} style={styles.withdrawnToggle}>
        <Text step="subhead" weight={600} tone="muted" style={styles.grow}>
          {t('fleet.withdrawn.title', { count: vehicles.length })}
        </Text>
        <Icon name={open ? 'expand' : 'forward'} size="sm" tone="subtle" />
      </Pressable>
      {open
        ? latestFirst.map((vehicle, i) => {
            const name = vehicleName(vehicle);
            const days = vehicle.withdrawnAt ? withdrawnDaysLeft(vehicle.withdrawnAt) : 30;
            return (
              <Card key={vehicle.id} style={styles.row} testID={`fleet-withdrawn-${i}`}>
                <View style={styles.dimmed}>
                  <CarImage vehicle={vehicle} width={WITHDRAWN_CAR} decorative />
                </View>
                <View style={styles.grow}>
                  <Text step="headline" weight={600}>
                    {name}
                  </Text>
                  <Text step="subhead" tone="muted">
                    {t('fleet.withdrawn.left', { year: vehicle.year, count: days })}
                  </Text>
                </View>
                <Button
                  testID={`fleet-restore-${i}`}
                  variant="tonal"
                  label={t('fleet.withdrawn.restore')}
                  accessibilityLabel={t('fleet.withdrawn.restoreSpoken', { name, year: vehicle.year })}
                  loading={restore.pendingId === vehicle.id}
                  onPress={() => void restore.run(vehicle.id)}
                />
              </Card>
            );
          })
        : null}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  grow: {
    flex: 1,
  },
  active: {
    overflow: 'hidden',
  },
  stage: {
    paddingTop: theme.space[6],
  },
  activeWords: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: theme.space[3],
    paddingHorizontal: theme.space[5],
    paddingTop: theme.space[4],
    paddingBottom: theme.space[4.5],
  },
  reading: {
    flexShrink: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3.5],
    paddingHorizontal: theme.space[4],
    paddingVertical: theme.space[3],
  },
  rowFoot: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: theme.space[2],
  },
  add: {
    gap: theme.space[2],
    paddingTop: theme.space[5],
    paddingHorizontal: theme.space[4],
  },
  addButton: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: theme.space[3],
    alignItems: 'center',
    justifyContent: 'center',
  },
  withdrawn: {
    gap: theme.space[2],
    paddingTop: theme.space[4],
    paddingHorizontal: theme.space[4],
  },
  withdrawnToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
    minHeight: theme.size.target,
    paddingHorizontal: theme.space[1],
  },
  dimmed: {
    opacity: theme.opacity.disabled,
  },
}));
