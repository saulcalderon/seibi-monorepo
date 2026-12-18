import { Stack, useNavigation, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import type { VehicleView } from '@/data/garage/types';
import { useGarage } from '@/data/garage/use-garage';
import { useActiveVehicle } from '@/data/preferences/store';
import { vehicleName } from '@/lib/format';
import { paintLabel } from '@/lib/paint';
import { dueItems, ringItems } from '@/reminders/due';
import { TabScroll } from '@/shell/tab-scroll';
import { EmptyCard } from '@/ui/empty-card';
import { Skeleton, SkeletonGroup, TextSkeleton } from '@/ui/feedback';
import { Segmented } from '@/ui/fields';
import { Text } from '@/ui/text';
import { CarStage } from '@/vehicle/car-stage';
import { EMPTY_SEGMENTS } from '@/vehicle/platform';

import { DETAIL_TABS, recordProgress, type DetailTab } from './detail-logic';
import { FichaTab } from './ficha-tab';
import { HistoryTab } from './history-tab';
import { PlanTab } from './plan-tab';
import { RecordProgress } from './record-progress';

/**
 * A car's page: the car on its platform, its name and Plate, how complete
 * its record is, and Historial · Plan · Ficha. Opening it makes the car the
 * active one, so the [+] over it acts on the car on screen. Withdrawing it,
 * here or from its form, goes back to where the page was opened.
 */
export function VehicleDetail({ vehicleId, tab }: { vehicleId: string; tab: DetailTab }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const router = useRouter();
  const garage = useGarage();
  const navigation = useNavigation();
  const here = garage.vehicles.find((v) => v.id === vehicleId);
  // Withdrawn: the car stays on screen as it was while the page leaves.
  const [last, setLast] = useState(here);
  if (here && here !== last) setLast(here);
  const leaving = !here && last !== undefined && garage.withdrawn.some((v) => v.id === vehicleId);
  const vehicle = here ?? (leaving ? last : undefined);
  useEffect(() => {
    // This screen's own back, so it also leaves from under the form's modal.
    if (leaving && navigation.canGoBack()) navigation.goBack();
  }, [leaving, navigation]);
  const { active, select } = useActiveVehicle(garage.vehicles);
  const found = here !== undefined;
  const isActive = active?.id === vehicleId;
  useEffect(() => {
    if (found && !isActive) select(vehicleId);
    // Only when it opens: switching cars in another tab must not switch back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [found, vehicleId]);

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: vehicle
            ? () => (
                <Pressable testID="vehicle-edit" accessibilityRole="button" accessibilityLabel={t('vehicleDetail.edit')} onPress={() => router.push(`/vehicle/${vehicle.id}/edit`)} hitSlop={theme.space[2]} style={styles.edit}>
                  <Text weight={600}>{t('common.edit')}</Text>
                </Pressable>
              )
            : undefined,
        }}
      />
      <TabScroll testID="vehicle-screen" headed paint={vehicle?.color} onRefresh={garage.refetch} refreshing={garage.isFetching && !garage.isLoading}>
        {vehicle ? (
          <Detail vehicle={vehicle} tab={tab} onTab={(next) => router.setParams({ tab: next })} />
        ) : garage.isLoading ? (
          <DetailSkeleton />
        ) : (
          <View style={styles.state}>
            {garage.isError ? (
              <EmptyCard alert testID="vehicle-error" icon="info" title={t('vehicleDetail.error')} body={t('feedback.checkConnection')} action={{ label: t('feedback.retry'), onPress: garage.refetch }} />
            ) : (
              <EmptyCard
                testID="vehicle-missing"
                icon="vehicle"
                title={t('vehicleDetail.missing.title')}
                body={t('vehicleDetail.missing.body')}
                action={{ label: t('vehicleDetail.missing.goFleet'), onPress: () => router.navigate('/fleet') }}
              />
            )}
          </View>
        )}
      </TabScroll>
    </>
  );
}

function Detail({ vehicle, tab, onTab }: { vehicle: VehicleView; tab: DetailTab; onTab: (tab: DetailTab) => void }) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const router = useRouter();
  const ring = ringItems(dueItems(vehicle));
  const details = [vehicle.year, vehicle.trimLevel, paintLabel(vehicle.color, t)].filter(Boolean).join(' · ');
  const progress = recordProgress(vehicle);
  return (
    <>
      <CarStage testID="vehicle-stage" vehicle={vehicle} segments={ring.length > 0 ? ring.map((i) => i.status) : EMPTY_SEGMENTS} width={width} share={STAGE_SHARE} />
      <View style={styles.head}>
        <Text testID="vehicle-name" step="largeTitle" family="display" heading>
          {vehicleName(vehicle)}
        </Text>
        <View style={styles.details}>
          <Text testID="vehicle-subtitle" step="body" tone="muted">
            {details}
          </Text>
          {vehicle.plate ? (
            <View style={styles.plate} accessible accessibilityLabel={t('vehicleDetail.plate', { plate: vehicle.plate })}>
              <Text step="subhead" weight={600} numeric>
                {vehicle.plate}
              </Text>
            </View>
          ) : null}
        </View>
        {progress < 100 ? (
          <RecordProgress testID="vehicle-progress" progress={progress} onPress={() => router.push({ pathname: '/complete-record', params: { vehicleId: vehicle.id } })} />
        ) : null}
      </View>
      <View style={styles.body}>
        <Segmented testID="detail-tabs" label={t('vehicleDetail.tabs.label')} value={tab} onChange={onTab} options={DETAIL_TABS.map((id) => ({ value: id, label: t(`vehicleDetail.tabs.${id}`) }))} />
        {tab === 'historial' ? <HistoryTab vehicle={vehicle} /> : tab === 'plan' ? <PlanTab vehicle={vehicle} /> : <FichaTab vehicle={vehicle} />}
      </View>
    </>
  );
}

const STAGE_SHARE = 0.8;

function DetailSkeleton() {
  const { theme } = useUnistyles();
  return (
    <SkeletonGroup testID="vehicle-loading">
      <View style={styles.loading}>
        <Skeleton width="72%" height={theme.size.hero} round="3xl" />
      </View>
      <View style={styles.head}>
        <TextSkeleton step="largeTitle" width="65%" />
        <TextSkeleton width="40%" />
      </View>
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create((theme) => ({
  edit: {
    minHeight: theme.size.target,
    justifyContent: 'center',
    paddingHorizontal: theme.space[2],
  },
  state: {
    paddingTop: theme.space[10],
    paddingHorizontal: theme.space[4],
  },
  loading: {
    alignItems: 'center',
    paddingVertical: theme.space[6],
  },
  head: {
    gap: theme.space[1],
    paddingTop: theme.space[4],
    paddingHorizontal: theme.space[5],
  },
  details: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.space[2.5],
  },
  plate: {
    paddingHorizontal: theme.space[2],
    paddingVertical: theme.space[0.5],
    borderRadius: theme.radius.sm,
    borderCurve: 'continuous',
    borderWidth: theme.size.border.thin,
    borderColor: theme.colors.line,
    backgroundColor: theme.colors.surface,
  },
  body: {
    gap: theme.space[4],
    paddingTop: theme.space[4],
    paddingHorizontal: theme.space[4],
  },
}));
