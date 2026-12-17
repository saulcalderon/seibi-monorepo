import { useRouter } from 'expo-router';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import type { VehicleView } from '@/data/garage/types';
import { taskMap, type MaintenanceTask } from '@/data/task/catalog';
import { knowledgeProfile, taskLabel, type KnowledgeLevel } from '@/lib/knowledge';
import { taskIcon } from '@/lib/task-icon';
import { Card, RowDivider } from '@/ui/card';
import type { IconName } from '@/ui/icon';
import { usePressed } from '@/ui/press';
import { StatusRing } from '@/ui/status-ring';
import { Text, type TextTone } from '@/ui/text';

import { dueLine, dueTitle, type DueItem, type DueStatus } from './due';

/** The word's colour for each status. */
export const DUE_TONE: Record<DueStatus, TextTone> = { overdue: 'overdue', soon: 'soon', ok: 'ok', unknown: 'unknown', personal: 'accent' };

export const dueIcon = (item: DueItem): IconName => (item.manual ? 'document' : taskIcon(item.taskCode));

/** A task's name at the person's level of knowledge. */
export function useTaskLabel(tasks: readonly MaintenanceTask[], level: KnowledgeLevel | null | undefined) {
  const byCode = taskMap(tasks);
  const k = knowledgeProfile(level);
  return (code: string) => taskLabel(byCode.get(code), code, k);
}

/** Opens what a row is about. */
export function useOpenDue() {
  const router = useRouter();
  return (item: DueItem, vehicleId: string) =>
    router.push({ pathname: '/reminder', params: item.manual ? { vehicleId, manual: item.manual.id } : { vehicleId, task: item.taskCode ?? '' } });
}

/**
 * One thing a car has coming up: its ring, its name, where it stands and its
 * status in a word. `car` adds the car's name, in a list of several cars.
 */
export function DueRow({
  item,
  measure,
  label,
  car,
  onPress,
  testID,
}: {
  item: DueItem;
  measure: VehicleView['measure'];
  label: (code: string) => string;
  car?: string;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ pressed });
  const title = dueTitle(item, label, t);
  const line = dueLine(item, measure, t);
  const when = [car ? `${car} · ${line.charAt(0).toLowerCase()}${line.slice(1)}` : line, item.manual?.repeatsYearly ? t('due.yearly') : null].filter(Boolean).join(' · ');
  const status = t(`due.status.${item.status}`);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={t('due.spoken', { title, status, when })}
      onPress={onPress}
      style={styles.row}
      {...pressHandlers}
    >
      <StatusRing icon={dueIcon(item)} status={item.status} fill={item.fill} />
      <View style={styles.body}>
        <View style={styles.words}>
          <Text step="headline" weight={600}>
            {title}
          </Text>
          <Text step="subhead" tone="muted">
            {when}
          </Text>
        </View>
        <Text step="footnote" weight={600} tone={DUE_TONE[item.status]} style={styles.status}>
          {status}
        </Text>
      </View>
    </Pressable>
  );
}

export interface DueEntry {
  item: DueItem;
  vehicle: VehicleView;
}

/** Rows in one white card, with a line between them. */
export function DueGroup({
  entries,
  label,
  showCar = false,
  testID,
}: {
  entries: readonly DueEntry[];
  label: (code: string) => string;
  showCar?: boolean;
  testID?: string;
}) {
  const open = useOpenDue();
  return (
    <Card testID={testID} style={styles.group}>
      {entries.map(({ item, vehicle }, i) => (
        <Fragment key={`${vehicle.id}-${item.id}`}>
          {i > 0 ? <RowDivider after="ring" /> : null}
          <DueRow
            item={item}
            measure={vehicle.measure}
            label={label}
            car={showCar ? vehicle.model : undefined}
            onPress={() => open(item, vehicle.id)}
            testID={testID ? `${testID}-${item.taskCode ?? i}` : undefined}
          />
        </Fragment>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create((theme, rt) => {
  const large = rt.fontScale >= theme.largeTextScale;
  return {
    group: {
      overflow: 'hidden',
      // The clip keeps pressed rows inside the corners; the shadow lives outside it on iOS, so it stays.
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
    // Large text: the status goes under the words instead of squeezing them.
    body: {
      flex: 1,
      flexDirection: large ? 'column' : 'row',
      alignItems: large ? 'flex-start' : 'center',
      gap: large ? theme.space[0.5] : theme.space[3],
    },
    words: {
      flexShrink: 1,
      flexGrow: 1,
    },
    status: {
      flexShrink: 0,
    },
  };
});
