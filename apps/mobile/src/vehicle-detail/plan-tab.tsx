import type { Reminder } from '@seibi/maintenance-engine/reminders';
import { useRouter } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import type { VehicleView } from '@/data/garage/types';
import { useGarage } from '@/data/garage/use-garage';
import { useProfile } from '@/data/profile/queries';
import { intervalText } from '@/data/reminder/text';
import { useRefreshVehicleData } from '@/data/vehicle/mutations';
import { taskIcon } from '@/lib/task-icon';
import { DUE_TONE, useTaskLabel } from '@/reminders/due-row';
import { Button } from '@/ui/button';
import { Card, RowDivider } from '@/ui/card';
import { Icon, type IconName } from '@/ui/icon';
import { usePressed } from '@/ui/press';
import { StatusRing } from '@/ui/status-ring';
import { Text } from '@/ui/text';

import { planGroups, planNote } from './detail-logic';

/**
 * Plan: every Maintenance task this car has, how often, and how it stands,
 * apart by where the interval comes from: the maker's published schedule,
 * with its links, or the general recommendation.
 */
export function PlanTab({ vehicle }: { vehicle: VehicleView }) {
  const { t } = useTranslation();
  const refresh = useRefreshVehicleData();
  const groups = planGroups(vehicle.reminders);
  const note = planNote(vehicle);
  const sources = note === 'found' ? (vehicle.schedule?.sources ?? []).slice(0, 3) : [];
  return (
    <>
      {note === 'pending' ? <GroupTitle icon="search" title={t('plan.pending', { model: vehicle.model })} testID="plan-pending" /> : null}
      {groups.model.length > 0 ? (
        <View style={styles.group}>
          <GroupTitle icon="guide" title={t('plan.manual')} testID="plan-manual" />
          <PlanRows vehicle={vehicle} reminders={groups.model} />
          {sources.map((source, i) => (
            <Pressable key={source.url} testID={`plan-source-${i}`} accessibilityRole="link" onPress={() => void openBrowserAsync(source.url)} style={styles.source}>
              <Text step="subhead" weight={600} tone="accent" numberOfLines={1} style={styles.sourceWords}>
                {source.title}
              </Text>
              <Icon name="external" size="xs" tone="accent" />
            </Pressable>
          ))}
        </View>
      ) : null}
      {groups.general.length > 0 ? (
        <View style={styles.group}>
          <GroupTitle icon="info" title={t('plan.general')} testID="plan-general" />
          <PlanRows vehicle={vehicle} reminders={groups.general} />
          <Text step="subhead" tone="muted" style={styles.note}>
            {t(groups.model.length > 0 ? 'plan.noteMixed' : 'plan.noteGeneral', { model: vehicle.model })}
          </Text>
          {note === 'search' ? (
            <Button testID="plan-search" variant="secondary" size="lg" block label={t('plan.search')} loading={refresh.isPending} onPress={() => refresh.mutate(vehicle.id)} />
          ) : null}
        </View>
      ) : null}
    </>
  );
}

function GroupTitle({ icon, title, testID }: { icon: IconName; title: string; testID?: string }) {
  return (
    <View style={styles.title} testID={testID}>
      <Icon name={icon} size="sm" tone="muted" />
      <Text step="subhead" weight={500} tone="muted" heading style={styles.sourceWords}>
        {title}
      </Text>
    </View>
  );
}

function PlanRows({ vehicle, reminders }: { vehicle: VehicleView; reminders: readonly Reminder[] }) {
  const { tasks } = useGarage();
  const label = useTaskLabel(tasks, useProfile().data?.knowledgeLevel);
  return (
    <Card style={styles.rows}>
      {reminders.map((reminder, i) => (
        <Fragment key={reminder.taskCode}>
          {i > 0 ? <RowDivider after="ring" /> : null}
          <PlanRow vehicle={vehicle} reminder={reminder} title={label(reminder.taskCode)} />
        </Fragment>
      ))}
    </Card>
  );
}

function PlanRow({ vehicle, reminder, title }: { vehicle: VehicleView; reminder: Reminder; title: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ pressed });
  const interval = intervalText(reminder, vehicle.measure, t) ?? '';
  const status = t(`due.status.${reminder.status}`);
  const fill = reminder.status === 'unknown' ? 0 : reminder.status === 'overdue' ? 1 : Math.min(0.98, Math.max(0.04, reminder.used));
  return (
    <Pressable
      testID={`plan-${reminder.taskCode}`}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${interval}, ${status}`}
      onPress={() => router.push({ pathname: '/reminder', params: { vehicleId: vehicle.id, task: reminder.taskCode } })}
      style={styles.row}
      {...pressHandlers}
    >
      <StatusRing icon={taskIcon(reminder.taskCode)} status={reminder.status} fill={fill} />
      <View style={styles.words}>
        <Text step="headline" weight={600}>
          {title}
        </Text>
        <Text step="subhead" tone="muted">
          {interval}
        </Text>
      </View>
      <Text step="footnote" weight={600} tone={DUE_TONE[reminder.status]}>
        {status}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  group: {
    gap: theme.space[2.5],
  },
  title: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
    paddingHorizontal: theme.space[1.5],
  },
  rows: {
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
    paddingLeft: theme.space[3],
    paddingRight: theme.space[4],
    paddingVertical: theme.space[3],
    variants: {
      pressed: { true: { backgroundColor: theme.colors.surface2 }, false: {} },
    },
  },
  words: {
    flex: 1,
  },
  source: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[1],
    minHeight: theme.size.target,
    paddingHorizontal: theme.space[1.5],
  },
  sourceWords: {
    flexShrink: 1,
  },
  note: {
    paddingHorizontal: theme.space[1.5],
  },
}));
