import { daysBetween } from '@seibi/maintenance-engine/days';
import { useRouter } from 'expo-router';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import type { VehicleView } from '@/data/garage/types';
import { useGarage } from '@/data/garage/use-garage';
import { useProfile } from '@/data/profile/queries';
import { dayToDate, formatWeekday, isoDate, relativeDaysLead } from '@/lib/format';
import { ScreenTitle } from '@/shell/screen-title';
import { TabScroll } from '@/shell/tab-scroll';
import { Button } from '@/ui/button';
import { Card, RowDivider, SectionHeader } from '@/ui/card';
import { Chip } from '@/ui/chip';
import { DateTile } from '@/ui/date-tile';
import { EmptyCard } from '@/ui/empty-card';
import { Skeleton, SkeletonGroup } from '@/ui/feedback';
import { Icon } from '@/ui/icon';
import { PressScale, usePressed } from '@/ui/press';
import { StatusRing } from '@/ui/status-ring';
import { Text } from '@/ui/text';
import { Track } from '@/ui/track';
import { RecordProgress } from '@/vehicle-detail/record-progress';
import { CarImage } from '@/vehicle/car-image';
import { CarStage } from '@/vehicle/car-stage';

import { allClear, avisos, knowsNothing, type Entry, type VisitEntry } from './avisos-logic';
import { appointmentFor, codesOf } from './detail-logic';
import { dueLine, dueTitle, ringItems, dueItems } from './due';
import { dueIcon, DueGroup, useOpenDue, useTaskLabel } from './due-row';
import { PushCard } from './push-card';

/** «Más adelante» starts with this many. */
const LATER = 5;

/**
 * Avisos: what each car needs, most urgent first, across all of them (the
 * chips narrow it to one). An overdue one is a card with what to do about
 * it; the rest are rows. A visit whose day went by is asked about on top.
 */
export function AvisosScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const garage = useGarage();
  const [chosen, setChosen] = useState<string | null>(null);
  const { vehicles } = garage;
  const only = vehicles.find((v) => v.id === chosen) ?? null;
  return (
    <TabScroll testID="avisos-screen" sky={0.6} onRefresh={garage.refetch} refreshing={garage.isFetching}>
      <ScreenTitle testID="avisos-title" title={t('tabs.reminders')} />
      {garage.isLoading ? (
        <View style={styles.content}>
          <SkeletonGroup testID="avisos-loading">
            <Skeleton width="100%" height={LOADING.card} round="3xl" />
            <Skeleton width="100%" height={LOADING.list} round="3xl" />
          </SkeletonGroup>
        </View>
      ) : garage.isError && vehicles.length === 0 ? (
        <View style={styles.content}>
          <EmptyCard
            alert
            testID="avisos-error"
            icon="info"
            title={t('reminders.error')}
            body={t('feedback.checkConnection')}
            action={{ label: t('feedback.retry'), onPress: garage.refetch, testID: 'avisos-error-retry' }}
          />
        </View>
      ) : vehicles.length === 0 ? (
        <View style={styles.content}>
          <EmptyCard
            testID="avisos-empty"
            icon="vehicle"
            title={t('reminders.empty.title')}
            body={t('reminders.empty.body')}
            action={{ label: t('reminders.empty.action'), onPress: () => router.push('/vehicle/new'), testID: 'avisos-add-vehicle' }}
          />
        </View>
      ) : (
        <>
          {vehicles.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters} accessibilityRole="radiogroup">
              <Chip testID="avisos-filter-all" radio label={t('reminders.filter.all')} selected={!only} onPress={() => setChosen(null)} />
              {vehicles.map((v) => (
                <Chip key={v.id} testID={`avisos-filter-${v.id}`} radio label={v.model} selected={only?.id === v.id} onPress={() => setChosen(v.id)} />
              ))}
            </ScrollView>
          ) : null}
          <Lists key={only?.id ?? 'all'} vehicles={only ? [only] : vehicles} />
        </>
      )}
    </TabScroll>
  );
}

const LOADING = { card: 160, list: 260 };

function Lists({ vehicles }: { vehicles: readonly VehicleView[] }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { tasks } = useGarage();
  const label = useTaskLabel(tasks, useProfile().data?.knowledgeLevel);
  const [allLater, setAllLater] = useState(false);
  const [snoozedOpen, setSnoozedOpen] = useState(false);
  const lists = avisos(vehicles);
  const many = vehicles.length > 1;
  const clear = allClear(lists);
  const nothingKnown = knowsNothing(lists);
  const complete = (vehicleId: string) => router.push({ pathname: '/complete-record', params: { vehicleId } });
  const later = allLater ? lists.later : lists.later.slice(0, LATER);
  return (
    <View style={styles.content}>
      {lists.past.map((visit) => (
        <WentCard key={visit.appointment.id} visit={visit} label={label} />
      ))}
      <PushCard />
      {clear ? (
        <AllClear vehicle={vehicles[0]} />
      ) : nothingKnown ? (
        <EmptyCard
          testID="avisos-unknown"
          icon="history"
          title={t('reminders.unknownAll.title')}
          body={t('reminders.unknownAll.body')}
          action={{ label: t('record.title'), onPress: () => complete(vehicles[0].id), testID: 'avisos-complete' }}
        />
      ) : !many && lists.incomplete.length > 0 ? (
        <Card style={styles.progress}>
          <RecordProgress testID="avisos-record" progress={lists.incomplete[0].progress} hint={t('record.hint')} onPress={() => complete(vehicles[0].id)} />
        </Card>
      ) : null}

      {lists.overdue.map((entry) => (
        <UrgentCard key={`${entry.vehicle.id}-${entry.item.id}`} entry={entry} label={label} />
      ))}
      {lists.coming.length > 0 ? <DueGroup testID="avisos-coming" entries={lists.coming} label={label} showCar={many} /> : null}

      {lists.visits.length > 0 ? (
        <View style={styles.section} testID="avisos-visits">
          <SectionHeader title={t('appointments.title')} />
          <Card style={styles.clip}>
            {lists.visits.map((visit, i) => (
              <Fragment key={visit.appointment.id}>
                {i > 0 ? <RowDivider /> : null}
                <VisitRow visit={visit} label={label} />
              </Fragment>
            ))}
          </Card>
        </View>
      ) : null}

      {later.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={t('reminders.later')} />
          <DueGroup testID="avisos-later" entries={later} label={label} showCar={many} />
          {lists.later.length > LATER ? (
            <MoreRow testID="avisos-later-all" label={allLater ? t('reminders.showLess') : t('reminders.showAll', { count: lists.later.length })} open={allLater} onPress={() => setAllLater((v) => !v)} />
          ) : null}
        </View>
      ) : null}

      {(many || clear) && !nothingKnown && lists.incomplete.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={t('record.pending')} />
          {lists.incomplete.map(({ vehicle, progress }) => (
            <IncompleteCar key={vehicle.id} vehicle={vehicle} progress={progress} onPress={() => complete(vehicle.id)} />
          ))}
        </View>
      ) : null}

      {lists.snoozed.length > 0 ? (
        <View>
          <MoreRow testID="avisos-snoozed" label={t('reminders.snoozedCount', { count: lists.snoozed.length })} open={snoozedOpen} onPress={() => setSnoozedOpen((v) => !v)} />
          {snoozedOpen ? <DueGroup testID="avisos-snoozed-row" entries={lists.snoozed} label={label} showCar={many} /> : null}
        </View>
      ) : null}
    </View>
  );
}

/** An overdue one: what it is, by how much, and the way to solve it. With a visit planned, it says so instead. */
function UrgentCard({ entry: { item, vehicle }, label }: { entry: Entry; label: (code: string) => string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const open = useOpenDue();
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ pressed });
  const codes = codesOf(item);
  const visit = appointmentFor(vehicle, codes);
  const title = dueTitle(item, label, t);
  const line = dueLine(item, vehicle.measure, t);
  const when = `${vehicle.model} · ${line.charAt(0).toLowerCase()}${line.slice(1)}`;
  const params = { vehicleId: vehicle.id, tasks: codes.join(',') };
  return (
    <View style={styles.urgent} testID={`avisos-urgent-${item.taskCode ?? item.id}`}>
      <Pressable testID={`avisos-urgent-${item.taskCode ?? item.id}-open`} accessibilityRole="button" accessibilityLabel={t('due.spoken', { title, status: t('due.status.overdue'), when })} onPress={() => open(item, vehicle.id)} style={styles.urgentTop} {...pressHandlers}>
        <StatusRing icon={dueIcon(item)} status="overdue" fill={1} size="lg" />
        <View style={styles.grow}>
          <Text step="footnote" weight={600} tone="overdue">
            {t('due.status.overdue')}
          </Text>
          <Text step="title3" family="display">
            {title}
          </Text>
          <Text step="subhead" tone="muted">
            {when}
          </Text>
        </View>
      </Pressable>
      {item.manual ? null : visit ? (
        <Button testID="avisos-see-visit" size="lg" block label={t('appointments.see')} onPress={() => router.push({ pathname: '/schedule-appointment', params: { ...params, appointmentId: visit.id } })} />
      ) : (
        <Button testID={`avisos-plan-${item.taskCode ?? ''}`} size="lg" block label={t('appointments.plan')} accessibilityLabel={`${t('appointments.plan')}: ${title}, ${vehicle.model}`} onPress={() => router.push({ pathname: '/schedule-appointment', params })} />
      )}
    </View>
  );
}

const visitTitle = (visit: VisitEntry, label: (code: string) => string, fallback: string) => {
  const [first, ...rest] = visit.appointment.taskCodes;
  if (!first) return fallback;
  return rest.length > 0 ? `${label(first)} +${rest.length}` : label(first);
};

/** «¿Ya fuiste al taller?», the day after a visit: yes records it with everything filled in; not yet moves the day. */
function WentCard({ visit, label }: { visit: VisitEntry; label: (code: string) => string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { appointment, vehicle } = visit;
  const ago = relativeDaysLead(daysBetween(isoDate(), appointment.scheduledOn), t);
  return (
    <View style={styles.went} testID="avisos-went">
      <View style={styles.wentTop}>
        <DateTile day={appointment.scheduledOn} />
        <View style={styles.grow}>
          <Text step="title3" family="display" tone="onInverse">
            {t('appointments.went.title')}
          </Text>
          <Text step="subhead" tone="onInverseMuted">
            {[visitTitle(visit, label, vehicle.model), appointment.shop, ago].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>
      <View style={styles.pair}>
        <View style={styles.grow}>
          <Button testID="avisos-went-yes" variant="secondary" block label={t('appointments.went.yes')} onPress={() => router.push({ pathname: '/record-service', params: { vehicleId: vehicle.id, appointmentId: appointment.id } })} />
        </View>
        <View style={styles.grow}>
          <Button testID="avisos-went-no" variant="onInverse" block label={t('appointments.went.no')} onPress={() => router.push({ pathname: '/schedule-appointment', params: { vehicleId: vehicle.id, appointmentId: appointment.id } })} />
        </View>
      </View>
    </View>
  );
}

function VisitRow({ visit, label }: { visit: VisitEntry; label: (code: string) => string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ pressed });
  const { appointment, vehicle } = visit;
  const title = visitTitle(visit, label, t('appointments.one'));
  const when = `${formatWeekday(appointment.scheduledOn, 'long')} ${dayToDate(appointment.scheduledOn).getDate()}`;
  const line = [vehicle.model, when, appointment.shop].filter(Boolean).join(' · ');
  return (
    <Pressable testID={`avisos-visit-${appointment.id}`} accessibilityRole="button" accessibilityLabel={`${t('appointments.one')}. ${title}, ${line}`} onPress={() => router.push({ pathname: '/schedule-appointment', params: { vehicleId: vehicle.id, appointmentId: appointment.id } })} style={styles.visit} {...pressHandlers}>
      <DateTile day={appointment.scheduledOn} top="month" />
      <View style={styles.grow}>
        <Text step="headline" weight={600}>
          {title}
        </Text>
        <Text step="subhead" tone="muted">
          {line}
        </Text>
      </View>
      <Icon name="forward" size="sm" tone="subtle" />
    </Pressable>
  );
}

/** Nothing to do: the car on its platform, all green. */
function AllClear({ vehicle }: { vehicle: VehicleView }) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  return (
    <View testID="avisos-clear" style={styles.clear}>
      <View style={styles.bleed}>
        <CarStage vehicle={vehicle} width={width} share={CLEAR_SHARE} segments={ringItems(dueItems(vehicle)).map((i) => i.status)} />
      </View>
      <Text step="title1" family="display" align="center" heading>
        {t('reminders.clear.title')}
      </Text>
      <Text tone="muted" align="center" style={styles.clearBody}>
        {t('reminders.clear.body')}
      </Text>
    </View>
  );
}

const CLEAR_SHARE = 0.7;

function IncompleteCar({ vehicle, progress, onPress }: { vehicle: VehicleView; progress: number; onPress: () => void }) {
  const { t } = useTranslation();
  const { pressed, pressHandlers } = usePressed();
  return (
    <Pressable testID={`avisos-record-${vehicle.id}`} accessibilityRole="button" accessibilityLabel={`${vehicle.model}. ${t('record.progress', { percent: progress })}`} accessibilityHint={t('record.title')} onPress={onPress} {...pressHandlers}>
      <PressScale pressed={pressed}>
        <Card style={styles.incomplete}>
          <CarImage vehicle={vehicle} width={INCOMPLETE_CAR} decorative />
          <View style={styles.incompleteWords}>
            <Text step="headline" weight={600}>
              {t('record.of', { model: vehicle.model, percent: progress })}
            </Text>
            <Track value={progress / 100} />
          </View>
          <Icon name="forward" size="sm" tone="subtle" />
        </Card>
      </PressScale>
    </Pressable>
  );
}

const INCOMPLETE_CAR = 76;

/** A quiet line that opens or closes more rows. */
function MoreRow({ label, open, onPress, testID }: { label: string; open: boolean; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onPress} style={styles.more}>
      <Text weight={500} tone="muted" style={styles.grow}>
        {label}
      </Text>
      <Icon name={open ? 'expand' : 'forward'} size="sm" tone="subtle" />
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  grow: {
    flex: 1,
  },
  clip: {
    overflow: 'hidden',
  },
  filters: {
    gap: theme.space[2],
    paddingHorizontal: theme.space[4],
    paddingTop: theme.space[3],
    // Room for the chips' shadow, which the scroll view would cut.
    paddingBottom: theme.space[2],
  },
  content: {
    gap: theme.space[3.5],
    paddingTop: theme.space[3],
    paddingHorizontal: theme.space[4],
  },
  section: {
    gap: theme.space[2.5],
    paddingTop: theme.space[2],
  },
  progress: {
    paddingHorizontal: theme.space[4.5],
    paddingVertical: theme.space[1.5],
  },
  urgent: {
    gap: theme.space[4],
    padding: theme.space[4],
    borderRadius: theme.radius.card,
    borderCurve: 'continuous',
    backgroundColor: theme.colors.surface,
    backgroundImage: `linear-gradient(180deg, ${theme.colors.overdueSoft} 0%, ${theme.colors.surface} 70%)`,
    boxShadow: theme.shadow.card,
  },
  urgentTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3.5],
    variants: {
      pressed: { true: { opacity: theme.opacity.pressed }, false: {} },
    },
  },
  went: {
    gap: theme.space[4],
    padding: theme.space[4.5],
    borderRadius: theme.radius.card,
    borderCurve: 'continuous',
    backgroundColor: theme.colors.inverse,
    boxShadow: theme.shadow.float,
  },
  wentTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3.5],
  },
  pair: {
    flexDirection: 'row',
    gap: theme.space[2],
  },
  visit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3.5],
    paddingLeft: theme.space[3],
    paddingRight: theme.space[4],
    paddingVertical: theme.space[3],
    variants: {
      pressed: { true: { backgroundColor: theme.colors.surface2 }, false: {} },
    },
  },
  clear: {
    alignItems: 'center',
    gap: theme.space[1],
    paddingTop: theme.space[2],
    paddingBottom: theme.space[3],
  },
  // The stage is as wide as the screen, past the content's margins.
  bleed: {
    marginHorizontal: -theme.space[4],
    paddingBottom: theme.space[4],
  },
  clearBody: {
    maxWidth: theme.size.readable,
  },
  incomplete: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[4],
    paddingLeft: theme.space[3],
    paddingRight: theme.space[4],
    paddingVertical: theme.space[2.5],
  },
  incompleteWords: {
    flex: 1,
    gap: theme.space[2],
  },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
    minHeight: theme.size.target,
    paddingHorizontal: theme.space[1],
  },
}));
