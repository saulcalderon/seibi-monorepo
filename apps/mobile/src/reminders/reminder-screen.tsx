import { Stack, useRouter } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StyleSheet } from 'react-native-unistyles';

import { errorMessage } from '@/data/errors';
import type { VehicleView } from '@/data/garage/types';
import { useGarage } from '@/data/garage/use-garage';
import { useProfile } from '@/data/profile/queries';
import { useCompleteManualReminder, useDeleteManualReminder, useReminderState } from '@/data/reminder/mutations';
import { taskMap } from '@/data/task/catalog';
import { formatDay } from '@/lib/format';
import { knowledgeProfile } from '@/lib/knowledge';
import { Button } from '@/ui/button';
import { Card, IconTile } from '@/ui/card';
import { DateTile } from '@/ui/date-tile';
import { EmptyCard } from '@/ui/empty-card';
import { Skeleton, SkeletonGroup, TextSkeleton } from '@/ui/feedback';
import { Icon } from '@/ui/icon';
import { Sky } from '@/ui/sky';
import { Text } from '@/ui/text';
import { confirm, notify } from '@/ui/toast';

import { AppointmentCard } from './appointment-card';
import { appointmentFor, codesOf, gauge, snoozedUntil, whyText } from './detail-logic';
import { dueIcon, useTaskLabel } from './due-row';
import { allItems, dueLine, dueTitle, type DueItem } from './due';
import { GaugeDial } from './gauge-dial';
import { LastDoneChips } from './last-done-chips';

/**
 * A Reminder's page: where it stands on a dial, why Seibi says so and on
 * whose word, and what to do: plan the visit, record it as done, or put it
 * off. One with no known last time asks for it instead.
 */
export function ReminderScreen({ vehicleId, taskCode, manualId }: { vehicleId?: string; taskCode?: string; manualId?: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const garage = useGarage();
  const vehicle = garage.vehicles.find((v) => v.id === vehicleId);
  const item = vehicle && allItems(vehicle).find((i) => (manualId ? i.manual?.id === manualId : taskCode !== undefined && codesOf(i).includes(taskCode)));
  return (
    <View style={styles.screen}>
      <Sky strength={0.5} />
      {item ? (
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.View hidesSharedBackground>
            <StatusPill item={item} />
          </Stack.Toolbar.View>
        </Stack.Toolbar>
      ) : null}
      {vehicle && item ? (
        item.manual ? (
          <ManualDetail key={item.id} vehicle={vehicle} item={item} />
        ) : (
          <TaskDetail key={item.id} vehicle={vehicle} item={item} />
        )
      ) : garage.isLoading ? (
        <View style={styles.loading}>
          <SkeletonGroup testID="reminder-loading">
            <TextSkeleton step="title1" width="70%" />
            <Skeleton width="100%" height={LOADING_HEIGHT} round="3xl" />
          </SkeletonGroup>
        </View>
      ) : (
        <View style={styles.loading}>
          <EmptyCard
            testID="reminder-gone"
            icon="reminders"
            title={t(garage.isError ? 'reminders.error' : 'reminders.detail.goneTitle')}
            body={t(garage.isError ? 'feedback.checkConnection' : 'reminders.detail.gone')}
            action={garage.isError ? { label: t('feedback.retry'), onPress: garage.refetch } : { label: t('common.back'), onPress: () => router.back() }}
          />
        </View>
      )}
    </View>
  );
}

const LOADING_HEIGHT = 280;

function StatusPill({ item }: { item: DueItem }) {
  const { t } = useTranslation();
  styles.useVariants({ status: item.status });
  return (
    <View style={styles.pill}>
      <Text testID="reminder-status" step="subhead" weight={600} tone={item.status === 'overdue' ? 'onInverse' : item.status === 'personal' ? 'accent' : item.status} maxFontSizeMultiplier={1.3}>
        {t(`due.status.${item.status}`)}
      </Text>
    </View>
  );
}

function TaskDetail({ vehicle, item }: { vehicle: VehicleView; item: DueItem }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { tasks } = useGarage();
  const level = useProfile().data?.knowledgeLevel;
  const label = useTaskLabel(tasks, level);
  const setState = useReminderState();
  const codes = codesOf(item);
  const reminder = item.reminder!;
  const dial = gauge(item, vehicle, t);
  const state = vehicle.states.find((s) => s.taskCode === item.taskCode);
  const appointment = appointmentFor(vehicle, codes);
  const description = taskMap(tasks).get(item.taskCode ?? '')?.description;
  const explain = knowledgeProfile(level).explain || reminder.status === 'unknown';
  const sources = reminder.source === 'model' ? (vehicle.schedule?.sources ?? []).slice(0, 3) : [];
  const [allSources, setAllSources] = useState(false);
  const params = { vehicleId: vehicle.id, tasks: codes.join(',') };
  const record = () => router.push({ pathname: '/record-service', params: appointment ? { ...params, appointmentId: appointment.id } : params });
  const plan = () => router.push({ pathname: '/schedule-appointment', params: appointment ? { ...params, appointmentId: appointment.id } : params });

  const wake = async () => {
    try {
      for (const taskCode of codes) await setState.mutateAsync({ vehicleId: vehicle.id, taskCode, patch: { snoozed_until: null, snoozed_until_reading: null } });
      notify.success(t('reminders.detail.restored'));
    } catch (e) {
      notify.error(errorMessage(e, t));
    }
  };

  const due = reminder.status === 'overdue' || reminder.status === 'soon';
  return (
    <>
      <ScrollView testID="reminder-detail" contentInsetAdjustmentBehavior="automatic" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Heading model={vehicle.model} title={dueTitle(item, label, t)} />
        {dial ? (
          <GaugeDial gauge={dial} icon={dueIcon(item)} />
        ) : (
          <View style={styles.ask}>
            <Card style={styles.askCard}>
              <View style={styles.askHead}>
                <IconTile icon={dueIcon(item)} tone="accent" />
                <View style={styles.grow}>
                  <Text step="title3" family="display">
                    {t('reminders.detail.askTitle')}
                  </Text>
                  <Text step="subhead" tone="muted">
                    {t('reminders.detail.askBody')}
                  </Text>
                </View>
              </View>
              <LastDoneChips vehicle={vehicle} codes={codes} dontKnow={reminder.unknownReason === 'dont_know'} />
              <Button testID="reminder-exact" variant="ghost" label={t('reminders.lastDone.exact')} trailingIcon="forward" onPress={() => router.push({ pathname: '/last-done', params: { vehicleId: vehicle.id, task: item.taskCode ?? '' } })} />
            </Card>
          </View>
        )}
        <View style={styles.why}>
          <Text step="headline" weight={600} heading>
            {t('why.title')}
          </Text>
          {explain && description ? <Text tone="muted">{description}</Text> : null}
          <Text testID="reminder-why" tone="muted">
            {whyText(item, vehicle, t)}
          </Text>
          <Pressable
            testID="reminder-source"
            accessibilityRole={sources.length > 0 ? 'button' : undefined}
            accessibilityState={sources.length > 0 ? { expanded: allSources } : undefined}
            disabled={sources.length === 0}
            onPress={() => setAllSources((s) => !s)}
            style={styles.source}
          >
            <Icon name="guide" size="sm" tone="muted" />
            <Text step="subhead" tone="muted" style={styles.shrink}>
              {t(reminder.source === 'model' ? 'why.sourceModel' : 'why.sourceGeneral')}
            </Text>
            {sources.length > 0 ? <Icon name={allSources ? 'expand' : 'forward'} size="xs" tone="subtle" /> : null}
          </Pressable>
          {allSources
            ? sources.map((source, i) => (
                <Pressable key={source.url} testID={`reminder-link-${i}`} accessibilityRole="link" onPress={() => void openBrowserAsync(source.url)} style={styles.source}>
                  <Text step="subhead" weight={600} tone="accent" numberOfLines={2} style={styles.shrink}>
                    {source.title}
                  </Text>
                  <Icon name="external" size="xs" tone="accent" />
                </Pressable>
              ))
            : null}
          {state && state.snoozeCount > 0 ? (
            <Text testID="reminder-snooze-count" step="subhead" tone="muted">
              {t('snooze.count', { count: state.snoozeCount })}
            </Text>
          ) : null}
          <Button testID="reminder-estimate" variant="secondary" icon="assistant" label={t('reminders.detail.estimate')} onPress={() => router.dismissTo({ pathname: '/estimates', params: { vehicle: vehicle.id, task: item.taskCode ?? '', at: String(Date.now()) } })} />
        </View>
      </ScrollView>
      <Actions>
        {reminder.snoozed ? (
          <Card style={styles.snoozed}>
            <Text weight={600} style={styles.grow}>
              {snoozedUntil(state, vehicle.measure, t)}
            </Text>
            <Button testID="reminder-wake" variant="tonal" label={t('snooze.wake')} loading={setState.isPending} onPress={() => void wake()} />
          </Card>
        ) : null}
        {appointment ? <AppointmentCard appointment={appointment} onChange={plan} testID="reminder-appointment" /> : null}
        {appointment ? null : <Button testID="reminder-schedule" size="lg" block label={t('appointments.plan')} variant={due ? 'primary' : 'secondary'} onPress={plan} />}
        <View style={styles.pair}>
          <View style={styles.grow}>
            <Button testID="reminder-done" size="lg" variant="secondary" block label={t('reminders.detail.did')} onPress={record} />
          </View>
          {due && !reminder.snoozed ? (
            <View style={styles.grow}>
              <Button testID="reminder-snooze" size="lg" variant="secondary" block label={t('snooze.title')} onPress={() => router.push({ pathname: '/snooze', params })} />
            </View>
          ) : null}
        </View>
      </Actions>
    </>
  );
}

/** A hand-written Reminder: its day, and done, change or delete. */
function ManualDetail({ vehicle, item }: { vehicle: VehicleView; item: DueItem }) {
  const { t } = useTranslation();
  const router = useRouter();
  const complete = useCompleteManualReminder();
  const remove = useDeleteManualReminder();
  const manual = item.manual!;
  const done = async () => {
    try {
      const next = await complete.mutateAsync(manual);
      notify.success(t('reminders.done'), next ? t('reminders.manual.next', { day: formatDay(next, 'long') }) : undefined);
      router.back();
    } catch (e) {
      notify.error(errorMessage(e, t));
    }
  };
  const deleteIt = async () => {
    const ok = await confirm({ title: t('reminders.deleteAsk', { title: manual.title }), confirmLabel: t('reminders.deleteConfirm'), cancelLabel: t('common.cancel'), destructive: true });
    if (!ok) return;
    try {
      await remove.mutateAsync(manual.id);
      notify.success(t('reminders.deleted'));
      router.back();
    } catch (e) {
      notify.error(errorMessage(e, t));
    }
  };
  return (
    <>
      <ScrollView testID="reminder-detail" contentInsetAdjustmentBehavior="automatic" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Heading model={vehicle.model} title={manual.title} />
        <View style={styles.ask}>
          <Card style={styles.day}>
            <DateTile day={manual.dueOn} top="month" />
            <View style={styles.grow}>
              <Text step="title3" family="display">
                {formatDay(manual.dueOn, 'long')}
              </Text>
              <Text tone={item.status === 'overdue' ? 'overdue' : 'muted'}>{dueLine(item, vehicle.measure, t)}</Text>
              {manual.repeatsYearly ? (
                <Text step="subhead" tone="muted">
                  {t('reminders.manual.yearly')}
                </Text>
              ) : null}
            </View>
          </Card>
          {manual.notes ? <Text tone="muted">{manual.notes}</Text> : null}
        </View>
      </ScrollView>
      <Actions>
        <Button testID="reminder-complete" size="lg" block label={t('reminders.manual.complete')} loading={complete.isPending} onPress={() => void done()} />
        <View style={styles.pair}>
          <View style={styles.grow}>
            <Button testID="reminder-edit" size="lg" variant="secondary" block label={t('common.edit')} onPress={() => router.push({ pathname: '/new-reminder', params: { vehicleId: vehicle.id, reminderId: manual.id } })} />
          </View>
          <View style={styles.grow}>
            <Button testID="reminder-delete" size="lg" variant="danger" block label={t('reminders.deleteConfirm')} loading={remove.isPending} onPress={() => void deleteIt()} />
          </View>
        </View>
      </Actions>
    </>
  );
}

function Heading({ model, title }: { model: string; title: string }) {
  return (
    <View style={styles.heading}>
      <Text weight={500} tone="muted">
        {model}
      </Text>
      <Text testID="reminder-title" step="title1" family="display" align="center" heading>
        {title}
      </Text>
    </View>
  );
}

function Actions({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return <View style={[styles.actions, { paddingBottom: insets.bottom + BOTTOM }]}>{children}</View>;
}

const BOTTOM = 8;

const styles = StyleSheet.create((theme) => ({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.bg,
  },
  loading: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: theme.space[4],
  },
  grow: {
    flex: 1,
  },
  shrink: {
    flexShrink: 1,
  },
  pill: {
    paddingHorizontal: theme.space[3],
    paddingVertical: theme.space[1],
    borderRadius: theme.radius.pill,
    variants: {
      status: {
        overdue: { backgroundColor: theme.colors.overdue },
        soon: { backgroundColor: theme.colors.soonSoft },
        ok: { backgroundColor: theme.colors.okSoft },
        unknown: { backgroundColor: theme.colors.unknownSoft },
        personal: { backgroundColor: theme.colors.accentSoft },
      },
    },
  },
  content: {
    gap: theme.space[4],
    paddingBottom: theme.space[6],
  },
  heading: {
    alignItems: 'center',
    gap: theme.space[0.5],
    paddingHorizontal: theme.space[5],
  },
  ask: {
    gap: theme.space[4],
    paddingHorizontal: theme.space[4],
  },
  askCard: {
    gap: theme.space[4],
    padding: theme.space[4.5],
  },
  askHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
  },
  why: {
    alignItems: 'flex-start',
    gap: theme.space[2],
    paddingHorizontal: theme.space[6],
  },
  source: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
    minHeight: theme.space[8],
  },
  day: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[4],
    padding: theme.space[4],
  },
  snoozed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
    paddingLeft: theme.space[4.5],
    paddingRight: theme.space[3],
    paddingVertical: theme.space[3],
  },
  actions: {
    gap: theme.space[2],
    paddingTop: theme.space[2],
    paddingHorizontal: theme.space[4],
  },
  pair: {
    flexDirection: 'row',
    gap: theme.space[2],
  },
}));
