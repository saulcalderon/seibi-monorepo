import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import type { VehicleView } from '@/data/garage/types';
import type { MaintenanceTask } from '@/data/task/catalog';
import { formatDay, formatNumber, greeting, measureLabel, vehicleName } from '@/lib/format';
import type { KnowledgeLevel } from '@/lib/knowledge';
import { paintLabel } from '@/lib/paint';
import { taskIcon } from '@/lib/task-icon';
import { carStatus, type DueItem, dueItems, dueTitle, homeSentence, needsAttention, nextItems, ringItems } from '@/reminders/due';
import { dueIcon, DueGroup, DUE_TONE, useOpenDue, useTaskLabel } from '@/reminders/due-row';
import { serviceTitle } from '@/data/service/title';
import { ProfileButton } from '@/shell/profile-button';
import { TabScroll } from '@/shell/tab-scroll';
import { motion } from '@/theme/tokens';
import { Button } from '@/ui/button';
import { Card, IconTile, SectionHeader } from '@/ui/card';
import { EmptyCard } from '@/ui/empty-card';
import { Skeleton, SkeletonGroup, TextSkeleton } from '@/ui/feedback';
import { Icon } from '@/ui/icon';
import { PressScale, usePressed } from '@/ui/press';
import { Text } from '@/ui/text';
import { CarImage, carOnItsWay } from '@/vehicle/car-image';
import { CarStage } from '@/vehicle/car-stage';
import { EMPTY_SEGMENTS } from '@/vehicle/platform';

import { mileageHint } from './home-logic';
import { Ticker } from './ticker';
import { YearCard } from './year-card';

/** «Próximos» shows this many; the rest are in Avisos. */
const TOP = 3;

export interface HomeProps {
  state: 'loading' | 'error' | 'ready';
  /** Loading failed but there is something saved to show. */
  stale: boolean;
  name: string | null;
  vehicles: readonly VehicleView[];
  active: VehicleView | null;
  tasks: readonly MaintenanceTask[];
  knowledgeLevel: KnowledgeLevel | null | undefined;
  onSwitch: () => void;
  onOpenVehicle: (id: string) => void;
  onUpdateMileage: (id: string) => void;
  onRecordService: (id: string) => void;
  onSeeAll: () => void;
  onAddVehicle: () => void;
  onRetry: () => void;
  refreshing: boolean;
}

/**
 * Inicio: how the active car is, in one sentence, over the car itself. Then
 * its odometer, what is coming up, the last thing done to it and this
 * year's money. The platform's segments are the same things as «Próximos»:
 * a drag brings each to the front, and the tag under the car names it.
 */
export function HomeScreen(props: HomeProps) {
  const { active, state, onRetry, refreshing } = props;
  return (
    <TabScroll testID="home-screen" paint={active?.color} onRefresh={onRetry} refreshing={refreshing}>
      <Greeting name={props.name} />
      {state === 'loading' ? (
        <HomeSkeleton />
      ) : state === 'error' ? (
        <HomeError onRetry={onRetry} />
      ) : active ? (
        <ActiveCar {...props} active={active} />
      ) : (
        <NoCar onAdd={props.onAddVehicle} />
      )}
    </TabScroll>
  );
}

function Greeting({ name }: { name: string | null }) {
  const { t } = useTranslation();
  const hello = greeting(t);
  return (
    <View style={styles.greeting}>
      <Text step="subhead" weight={500} tone="muted" style={styles.grow}>
        {name ? t('home.hello', { greeting: hello, name }) : hello}
      </Text>
      <ProfileButton />
    </View>
  );
}

function ActiveCar({
  active,
  vehicles,
  tasks,
  knowledgeLevel,
  stale,
  onSwitch,
  onOpenVehicle,
  onUpdateMileage,
  onRecordService,
  onSeeAll,
  onRetry,
}: HomeProps & { active: VehicleView }) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const label = useTaskLabel(tasks, knowledgeLevel);
  const items = dueItems(active);
  const ring = ringItems(items);
  const hasMileage = active.odometer != null;
  const sentence = homeSentence({ model: active.model, hasMileage, items, measure: active.measure }, label, t);
  // The front segment belongs to one car: another car starts at its most urgent one.
  const [front, setFront] = useState({ id: active.id, index: 0 });
  const onFront = useCallback((index: number) => setFront({ id: active.id, index }), [active.id]);
  const shown = ring[front.id === active.id ? Math.min(front.index, ring.length - 1) : 0];
  const attention = needsAttention(items);
  const last = active.services[0];
  const enter = reduced ? undefined : FadeInDown.duration(motion.section);

  return (
    <View key={active.id}>
      {stale ? <StaleNote onRetry={onRetry} /> : null}
      <Animated.View entering={enter} style={styles.sentence} accessible accessibilityRole="header" accessibilityLabel={`${sentence.title}. ${sentence.body}`} testID="home-sentence">
        <Text step="largeTitle" family="display" testID="home-sentence-title">
          {sentence.title}
        </Text>
        <Text tone="muted">{carOnItsWay(active) ? t('home.say.drawing') : sentence.body}</Text>
      </Animated.View>

      <View style={styles.stage}>
        <CarStage testID="home-stage" vehicle={active} segments={ring.length > 0 ? ring.map((i) => i.status) : EMPTY_SEGMENTS} width={width} onFront={onFront} />
      </View>
      {shown && hasMileage ? <FrontTag item={shown} vehicleId={active.id} label={label} /> : null}

      {hasMileage ? (
        <Odometer vehicle={active} onUpdate={() => onUpdateMileage(active.id)} />
      ) : (
        <View style={styles.block}>
          <AskMileage onAdd={() => onUpdateMileage(active.id)} />
        </View>
      )}
      {vehicles.length > 1 ? (
        <View style={styles.block}>
          <SwitchCar vehicles={vehicles} active={active} onPress={onSwitch} />
        </View>
      ) : null}

      {items.length > 0 ? (
        <View style={styles.section} testID="home-next">
          <SectionHeader title={t('home.next')} count={attention.length} action={t('home.seeAll')} onAction={onSeeAll} testID="home-next-header" />
          <DueGroup testID="home-next-row" entries={nextItems(items, TOP).map((item) => ({ item, vehicle: active }))} label={label} />
        </View>
      ) : null}

      <View style={styles.section} testID="home-last">
        <SectionHeader title={t(last ? 'home.last' : 'home.history')} />
        {last ? (
          <LastService
            title={serviceTitle(last, label, t)}
            place={last.shop ?? t('home.noShop')}
            day={formatDay(last.performedOn)}
            icon={taskIcon(last.items[0]?.taskCode)}
            onPress={() => onOpenVehicle(active.id)}
          />
        ) : (
          <EmptyCard
            testID="home-history-empty"
            icon="service"
            title={t('home.emptyHistory.title')}
            body={t('home.emptyHistory.body')}
            secondary={{ label: t('actions.service.title'), onPress: () => onRecordService(active.id), testID: 'home-record-service' }}
          />
        )}
        <YearCard vehicle={active} testID="home-year" />
      </View>
    </View>
  );
}

/** The segment in front, in words. It opens what it names. */
function FrontTag({ item, vehicleId, label }: { item: DueItem; vehicleId: string; label: (code: string) => string }) {
  const { t } = useTranslation();
  const open = useOpenDue();
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ status: item.status });
  const title = dueTitle(item, label, t);
  const status = t(`due.status.${item.status}`).toLowerCase();
  return (
    <View style={styles.tagPlace}>
      <Pressable testID="home-front" accessibilityRole="button" accessibilityLabel={`${title}, ${status}`} onPress={() => open(item, vehicleId)} {...pressHandlers}>
        <PressScale pressed={pressed}>
          <View style={styles.tag}>
            <Icon name={dueIcon(item)} size="md" tone={item.status === 'personal' ? 'accent' : item.status} />
            <Text step="subhead" weight={600} tone={DUE_TONE[item.status]} style={styles.shrink}>
              {title} · {status}
            </Text>
          </View>
        </PressScale>
      </Pressable>
    </View>
  );
}

function Odometer({ vehicle, onUpdate }: { vehicle: VehicleView; onUpdate: () => void }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const measure = measureLabel(vehicle.measure);
  const details = [vehicleName(vehicle), vehicle.year, paintLabel(vehicle.color, t)].filter(Boolean).join(' · ');
  const hint = mileageHint(vehicle.mileagePrompt, t);
  const value = formatNumber(vehicle.odometer ?? 0);
  return (
    <View style={styles.odometer}>
      <View style={styles.grow} accessible accessibilityLabel={`${details}. ${t('home.mileage.spoken', { value, measure })}`} testID="home-odometer">
        <Text step="subhead" weight={500} tone="muted">
          {details}
        </Text>
        <View style={styles.reading}>
          <Ticker text={value} fontSize={theme.type.odometer.fontSize} style={styles.number} />
          <Text step="headline" weight={500} tone="muted" style={styles.measure}>
            {measure}
          </Text>
        </View>
        {hint ? (
          <Text step="footnote" tone="muted" testID="home-mileage-hint">
            {hint}
          </Text>
        ) : null}
      </View>
      <Button testID="home-update-mileage" label={t('home.mileage.update')} accessibilityLabel={t('home.mileage.updateSpoken')} onPress={onUpdate} />
    </View>
  );
}

/** A new car without a reading: the one thing Seibi needs first. */
function AskMileage({ onAdd }: { onAdd: () => void }) {
  const { t } = useTranslation();
  return (
    <Card testID="home-ask-mileage" style={styles.ask}>
      <View style={styles.askRow}>
        <IconTile icon="mileage" tone="accent" />
        <View style={styles.grow}>
          <Text step="title3" family="display">
            {t('home.ask.title')}
          </Text>
          <Text step="subhead" tone="muted">
            {t('home.ask.body')}
          </Text>
        </View>
      </View>
      <Button testID="home-add-mileage" size="lg" block label={t('home.ask.action')} onPress={onAdd} />
    </Card>
  );
}

/** With two cars it names the other one and how it is; with more, the one that needs attention most. */
function SwitchCar({ vehicles, active, onPress }: { vehicles: readonly VehicleView[]; active: VehicleView; onPress: () => void }) {
  const { t } = useTranslation();
  const { pressed, pressHandlers } = usePressed();
  const rank = { overdue: 0, soon: 1, unknown: 2, ok: 3 } as const;
  const others = vehicles
    .filter((v) => v.id !== active.id)
    .map((vehicle) => ({ vehicle, status: carStatus(dueItems(vehicle), t) }))
    .sort((a, b) => rank[a.status.status] - rank[b.status.status]);
  const { vehicle, status } = others[0];
  const line = t('home.switch.other', { model: vehicle.model, status: status.label.toLowerCase() });
  return (
    <Pressable testID="home-switch" accessibilityRole="button" accessibilityLabel={`${t('home.switch.title')}. ${line}`} onPress={onPress} {...pressHandlers}>
      <PressScale pressed={pressed}>
        <Card style={styles.switch}>
          <CarImage vehicle={vehicle} width={SWITCH_CAR} decorative />
          <View style={styles.grow}>
            <Text step="headline" weight={600}>
              {t('home.switch.title')}
            </Text>
            <Text step="subhead" tone="muted">
              {line}
            </Text>
          </View>
          <Icon name="expand" size="sm" tone="subtle" />
        </Card>
      </PressScale>
    </Pressable>
  );
}

const SWITCH_CAR = 84;

function LastService({ title, place, day, icon, onPress }: { title: string; place: string; day: string; icon: ReturnType<typeof taskIcon>; onPress: () => void }) {
  const { pressed, pressHandlers } = usePressed();
  return (
    <Pressable testID="home-last-service" accessibilityRole="button" accessibilityLabel={`${title}, ${place}, ${day}`} onPress={onPress} {...pressHandlers}>
      <PressScale pressed={pressed}>
        <Card style={styles.last}>
          <IconTile icon={icon} tone="ok" />
          <View style={styles.grow}>
            <Text step="headline" weight={600}>
              {title}
            </Text>
            <Text step="subhead" tone="muted">
              {place}
            </Text>
          </View>
          <Text step="subhead" tone="muted" numeric>
            {day}
          </Text>
        </Card>
      </PressScale>
    </Pressable>
  );
}

/** What is on screen was saved earlier: the phone has no connection now. */
function StaleNote({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.block}>
      <Pressable testID="home-stale" accessibilityRole="button" accessibilityLabel={`${t('home.stale')} ${t('feedback.retry')}`} onPress={onRetry} style={styles.stale}>
        <Icon name="info" size="md" tone="soon" />
        <Text step="subhead" weight={600} tone="soon" style={styles.grow}>
          {t('home.stale')}
        </Text>
      </Pressable>
    </View>
  );
}

function NoCar({ onAdd }: { onAdd: () => void }) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  return (
    <View testID="home-empty">
      <View style={styles.sentence}>
        <Text step="largeTitle" family="display" heading>
          {t('home.empty.title')}
        </Text>
        <Text tone="muted">{t('home.empty.body')}</Text>
      </View>
      <View style={styles.emptyStage}>
        <CarStage vehicle={null} segments={EMPTY_SEGMENTS} width={width} />
      </View>
      <View style={styles.block}>
        <Button testID="home-add-vehicle" size="lg" block label={t('home.empty.action')} onPress={onAdd} />
      </View>
    </View>
  );
}

function HomeError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.error}>
      <EmptyCard
        alert
        testID="home-error"
        icon="info"
        title={t('home.error')}
        body={t('feedback.checkConnection')}
        action={{ label: t('feedback.retry'), onPress: onRetry, testID: 'home-error-retry' }}
      />
    </View>
  );
}

function HomeSkeleton() {
  const { theme } = useUnistyles();
  return (
    <SkeletonGroup testID="home-loading">
      <View style={styles.sentence}>
        <TextSkeleton step="largeTitle" width="85%" />
        <TextSkeleton width="60%" />
      </View>
      <View style={styles.loadingStage}>
        <Skeleton width="72%" height={theme.size.hero} round="3xl" />
      </View>
      <View style={styles.section}>
        <Skeleton width="55%" height={theme.type.odometer.lineHeight} round="lg" />
        <Skeleton width="100%" height={theme.size.hero} round="3xl" />
      </View>
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  grow: {
    flex: 1,
  },
  shrink: {
    flexShrink: 1,
  },
  greeting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
    paddingLeft: theme.space[5],
    paddingRight: theme.space[4],
  },
  sentence: {
    gap: theme.space[1.5],
    paddingTop: theme.space[1.5],
    paddingHorizontal: theme.space[5],
  },
  stage: {
    paddingTop: theme.space[3.5],
  },
  tagPlace: {
    alignItems: 'center',
    paddingHorizontal: theme.space[5],
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
    minHeight: theme.size.target,
    paddingHorizontal: theme.space[4],
    paddingVertical: theme.space[1],
    borderRadius: theme.radius.pill,
    variants: {
      status: {
        overdue: { backgroundColor: theme.colors.overdueSoft },
        soon: { backgroundColor: theme.colors.soonSoft },
        ok: { backgroundColor: theme.colors.okSoft },
        personal: { backgroundColor: theme.colors.accentSoft },
        unknown: { backgroundColor: theme.colors.unknownSoft },
      },
    },
  },
  odometer: {
    flexDirection: rt.fontScale >= theme.largeTextScale ? 'column' : 'row',
    alignItems: rt.fontScale >= theme.largeTextScale ? 'flex-start' : 'flex-end',
    gap: theme.space[3],
    paddingTop: theme.space[4],
    paddingLeft: theme.space[5],
    paddingRight: theme.space[4],
  },
  reading: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: theme.space[1],
  },
  number: {
    ...theme.type.odometer,
    fontFamily: theme.fonts.display,
    fontVariant: ['tabular-nums'],
  },
  measure: {
    paddingBottom: theme.space[2],
  },
  block: {
    paddingTop: theme.space[4],
    paddingHorizontal: theme.space[4],
  },
  ask: {
    gap: theme.space[4],
    padding: theme.space[4.5],
  },
  askRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
  },
  switch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
    paddingLeft: theme.space[3],
    paddingRight: theme.space[4],
    paddingVertical: theme.space[2.5],
  },
  section: {
    gap: theme.space[3],
    paddingTop: theme.space[5],
    paddingHorizontal: theme.space[4],
  },
  last: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
    paddingLeft: theme.space[3],
    paddingRight: theme.space[4],
    paddingVertical: theme.space[3],
  },
  stale: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2.5],
    minHeight: theme.size.target,
    paddingHorizontal: theme.space[3.5],
    paddingVertical: theme.space[2.5],
    borderRadius: theme.radius['2xl'],
    borderCurve: 'continuous',
    backgroundColor: theme.colors.soonSoft,
  },
  emptyStage: {
    paddingVertical: theme.space[8],
  },
  error: {
    paddingTop: theme.space[16],
    paddingHorizontal: theme.space[4],
  },
  loadingStage: {
    alignItems: 'center',
    paddingVertical: theme.space[6],
  },
}));
