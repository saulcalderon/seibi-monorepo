import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import type { ServiceRecord, VehicleView } from '@/data/garage/types';
import { useGarage } from '@/data/garage/use-garage';
import { useProfile } from '@/data/profile/queries';
import { serviceTitle } from '@/data/service/title';
import { YearCard } from '@/home/year-card';
import { formatDay, formatUsd } from '@/lib/format';
import { taskIcon } from '@/lib/task-icon';
import { useTaskLabel } from '@/reminders/due-row';
import { Card } from '@/ui/card';
import { EmptyCard } from '@/ui/empty-card';
import { Icon } from '@/ui/icon';
import { usePressed } from '@/ui/press';
import { Text } from '@/ui/text';

/** Historial: this year's money and every Service, newest first, on a line. A row opens the Service. */
export function HistoryTab({ vehicle }: { vehicle: VehicleView }) {
  const { t } = useTranslation();
  const router = useRouter();
  const params = { vehicleId: vehicle.id };
  if (vehicle.services.length === 0) {
    return (
      <EmptyCard
        testID="history-empty"
        icon="service"
        title={t('vehicleDetail.history.emptyTitle')}
        body={t('vehicleDetail.history.emptyBody')}
        action={{ label: t('actions.service.title'), onPress: () => router.push({ pathname: '/record-service', params }), testID: 'record-service' }}
        secondary={{ label: t('vehicleDetail.history.complete'), onPress: () => router.push({ pathname: '/complete-record', params }), testID: 'history-complete' }}
      />
    );
  }
  return (
    <>
      <YearCard vehicle={vehicle} testID="history-year" />
      <Card style={styles.timeline} testID="history-services">
        {vehicle.services.map((service, i) => (
          <TimelineRow key={service.id} service={service} last={i === vehicle.services.length - 1} testID={`service-${i}`} onPress={() => router.push({ pathname: '/service', params: { serviceId: service.id, ...params } })} />
        ))}
      </Card>
    </>
  );
}

function TimelineRow({ service, last, onPress, testID }: { service: ServiceRecord; last: boolean; onPress: () => void; testID: string }) {
  const { t } = useTranslation();
  const garage = useGarage();
  const label = useTaskLabel(garage.tasks, useProfile().data?.knowledgeLevel);
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ pressed });
  const title = serviceTitle(service, label, t);
  const meta = [formatDay(service.performedOn), service.shop].filter(Boolean).join(' · ');
  const cost = service.totalCost == null ? null : formatUsd(service.totalCost);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={[title, meta, cost].filter(Boolean).join(', ')} onPress={onPress} style={styles.row} {...pressHandlers}>
      <View style={styles.rail}>
        {last ? null : <View style={styles.line} />}
        <View style={styles.dot}>
          <Icon name={taskIcon(service.items[0]?.taskCode)} size="quick" tone="ok" fixed />
        </View>
      </View>
      <View style={styles.words}>
        <Text step="headline" weight={600}>
          {title}
        </Text>
        <Text step="subhead" tone="muted">
          {meta}
        </Text>
      </View>
      {cost ? (
        <Text step="headline" weight={600} numeric>
          {cost}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  timeline: {
    overflow: 'hidden',
    paddingVertical: theme.space[1],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
    paddingHorizontal: theme.space[4],
    variants: {
      pressed: { true: { backgroundColor: theme.colors.surface2 }, false: {} },
    },
  },
  rail: {
    alignSelf: 'stretch',
    width: theme.size.tile.sm,
    justifyContent: 'center',
  },
  // From this dot's centre to the next one's: rows are as tall as their words.
  line: {
    position: 'absolute',
    top: '50%',
    height: '100%',
    left: theme.size.tile.sm / 2 - theme.size.border.thin,
    width: theme.size.border.focus,
    backgroundColor: theme.scene.track,
  },
  dot: {
    width: theme.size.tile.sm,
    height: theme.size.tile.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.okSoft,
  },
  words: {
    flex: 1,
    paddingVertical: theme.space[3],
  },
}));
