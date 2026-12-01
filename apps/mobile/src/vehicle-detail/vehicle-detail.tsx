import { Stack, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View, type ScrollViewInstance, type ViewInstance } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScopedTheme, StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useGarage } from '@/data/garage/use-garage';
import { formatNumber, measureLabel, vehicleName } from '@/lib/format';
import { TabScroll } from '@/shell/tab-scroll';
import { paintHex } from '@/theme/garage';
import { Button, IconButton } from '@/ui/button';
import { Card, RowDivider } from '@/ui/card';
import { EmptyState, ErrorState, ListRowSkeleton, SkeletonGroup } from '@/ui/feedback';
import { Segmented } from '@/ui/fields';
import { Icon, type IconName } from '@/ui/icon';
import { PressScale, usePressed } from '@/ui/press';
import { Text, type TextTone } from '@/ui/text';
import { VehicleArt } from '@/vehicle/vehicle-art';

import { DataTab } from './data-tab';
import { healthTone, type DetailFocus } from './detail-logic';
import { HistoryTab } from './history-tab';
import { MaintenanceTab } from './maintenance-tab';
import { UsageTab } from './usage-tab';

export type DetailTab = 'mantenimiento' | 'historial' | 'uso' | 'datos';
const TABS: DetailTab[] = ['mantenimiento', 'historial', 'uso', 'datos'];
const VALID = new Set<string>(TABS);

export function detailTab(raw: string | undefined): DetailTab {
  return raw && VALID.has(raw) ? (raw as DetailTab) : 'mantenimiento';
}

const HERO_HEIGHT = 224;
/** Approximate page width for the hero's silhouette cap (the floor's own ratio). */
const HERO_WIDTH = 390;

/** A section the screen can scroll to: a Reminder group in Mantenimiento, or «Rutinas semanales» in Uso. */
export type DetailAnchor = 'overdue' | 'soon' | 'ok' | 'unknown' | 'routines';

/** Hands a tab a ref callback for each section it can be scrolled to. */
export type AnchorRef = (anchor: DetailAnchor) => (node: ViewInstance | null) => void;

/**
 * Detalle del Vehículo (S6, SEI-61), ported from the PWA's VehicleDetail.tsx
 * as of PR #54: the hero, the three tiles and the Mantenimiento · Historial ·
 * Uso · Datos tabs, on the garage palette as Inicio. The tab is the `tab`
 * route param so `vehicle/<id>?tab=historial` opens it directly; `focus`
 * (`overdue` or `soon`, from Inicio's «N por atender») scrolls Mantenimiento
 * to that group once the data is in. The Estado tile does the same with the
 * Vehicle's health, and the Uso tile scrolls to «Rutinas semanales».
 */
export function VehicleDetail({ vehicleId, tab, focus }: { vehicleId: string; tab: DetailTab; focus?: DetailFocus }) {
  const { t } = useTranslation();
  const { rt } = useUnistyles();
  const router = useRouter();
  const garage = useGarage();
  const vehicle = garage.vehicles.find((v) => v.id === vehicleId);
  const { scroll, anchorRef, focusAnchor, setInsetTop } = useScrollAnchors(focus ?? null, tab, vehicle != null);

  const setTab = (next: DetailTab) => router.setParams({ tab: next });
  const focusOn = (anchor: DetailAnchor, on: DetailTab) => {
    focusAnchor(anchor);
    if (tab !== on) setTab(on);
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: vehicle ? vehicleName(vehicle) : '',
          // The header is transparent on iOS and its two-line title sits over the scrolling hero and tabs: a hard edge
          // keeps the content from showing through the title (iOS 26+; earlier versions ignore it).
          scrollEdgeEffects: { top: 'hard' },
          headerTitle: vehicle
            ? () => (
                <View style={styles.headerTitle} accessible accessibilityRole="header">
                  <Text step="headline" weight={600} testID="vehicle-name">
                    {vehicleName(vehicle)}
                  </Text>
                  <Text step="caption" tone="muted" testID="vehicle-subtitle">
                    {[vehicle.year, vehicle.trimLevel, vehicle.plate].filter(Boolean).join(' · ')}
                  </Text>
                </View>
              )
            : undefined,
          headerRight: vehicle
            ? () => (
                <IconButton
                  testID="vehicle-edit"
                  icon="edit"
                  label={t('vehicleDetail.edit')}
                  onPress={() => router.push(`/vehicle/${vehicle.id}/edit`)}
                />
              )
            : undefined,
        }}
      />
      <ScopedTheme name={rt.themeName === 'dark' ? 'dark' : 'garage'}>
        <TabScroll testID="vehicle-screen" flush ref={scroll}>
          {garage.isLoading ? (
            <View style={styles.section}>
              <SkeletonGroup>
                <Card>
                  <ListRowSkeleton tile={false} />
                  <RowDivider />
                  <ListRowSkeleton tile={false} />
                </Card>
              </SkeletonGroup>
            </View>
          ) : garage.isError ? (
            <View style={styles.section}>
              <ErrorState onRetry={garage.refetch} />
            </View>
          ) : vehicle ? (
            <View style={styles.body}>
              <View style={styles.hero} testID="vehicle-hero">
                <VehicleArt vehicle={vehicle} paint={paintHex(vehicle.color)} silhouetteWidth={HERO_WIDTH * 0.9} testID="vehicle-hero-art" />
              </View>
              <View style={styles.tiles}>
                <Tile
                  testID="tile-odometer"
                  icon="mileage"
                  value={vehicle.odometer != null ? formatNumber(vehicle.odometer) : '—'}
                  caption={measureLabel(vehicle.measure)}
                  label={t('vehicleDetail.tiles.mileageSpoken', {
                    value: vehicle.odometer != null ? formatNumber(vehicle.odometer) : t('home.mileage.none'),
                    measure: measureLabel(vehicle.measure),
                  })}
                  hint={t('vehicleDetail.tiles.mileageHint')}
                  onPress={() => router.push({ pathname: '/update-mileage', params: { vehicleId: vehicle.id } })}
                />
                <Tile
                  testID="tile-health"
                  icon="privacy"
                  value={t(`status.${vehicle.health}`)}
                  word
                  tone={healthTone(vehicle.health)}
                  caption={vehicle.pending > 0 ? t('vehicleDetail.tiles.attention', { count: vehicle.pending }) : t('vehicleDetail.tiles.clear')}
                  hint={t('vehicleDetail.tiles.healthHint')}
                  onPress={() => focusOn(vehicle.health, 'mantenimiento')}
                />
                <Tile
                  testID="tile-usage"
                  icon="route"
                  value={vehicle.usage ? formatNumber(vehicle.usage.perDay * 7) : '—'}
                  caption={t('vehicleDetail.tiles.perWeek')}
                  label={
                    vehicle.usage
                      ? t('vehicleDetail.tiles.usageSpoken', { value: formatNumber(vehicle.usage.perDay * 7), measure: measureLabel(vehicle.measure) })
                      : t('vehicleDetail.tiles.usageNone')
                  }
                  hint={t('vehicleDetail.tiles.usageHint')}
                  onPress={() => focusOn('routines', 'uso')}
                />
              </View>
              <Segmented
                testID="detail-tabs"
                label={t('vehicleDetail.tabs.label')}
                value={tab}
                onChange={setTab}
                options={TABS.map((id) => ({ value: id, label: t(`vehicleDetail.tabs.${id}`) }))}
              />
              {tab === 'mantenimiento' ? <MaintenanceTab vehicle={vehicle} anchor={anchorRef} /> : null}
              {tab === 'historial' ? <HistoryTab vehicle={vehicle} /> : null}
              {tab === 'uso' ? <UsageTab vehicle={vehicle} anchor={anchorRef} /> : null}
              {tab === 'datos' ? <DataTab vehicle={vehicle} /> : null}
            </View>
          ) : (
            <View style={styles.section}>
              <EmptyState
                testID="vehicle-missing"
                icon="vehicle"
                title={t('vehicleDetail.missing.title')}
                body={t('vehicleDetail.missing.body')}
                action={<Button variant="secondary" label={t('vehicleDetail.missing.goFleet')} onPress={() => router.replace('/fleet')} />}
              />
            </View>
          )}
        </TabScroll>
      </ScopedTheme>
      <TopInsetProbe onChange={setInsetTop} />
    </>
  );
}

/**
 * Scrolling to a section (PR #54's `scrollIntoView` with `scroll-mt-4`): a
 * pending anchor scrolls the screen once its tab is showing and the Vehicle
 * has loaded, so the section's top sits 16 pt under the header. The route's
 * `focus` is the first pending anchor; the Estado and Uso tiles set others.
 * An anchor its tab doesn't draw (no «Por vencer» group) is dropped.
 */
function useScrollAnchors(initial: DetailAnchor | null, tab: DetailTab, loaded: boolean) {
  const { theme } = useUnistyles();
  const reduced = useReducedMotion();
  const scroll = useRef<ScrollViewInstance>(null);
  const nodes = useRef(new Map<DetailAnchor, ViewInstance>());
  const refs = useRef(new Map<DetailAnchor, (node: ViewInstance | null) => void>());
  const pending = useRef<DetailAnchor | null>(initial);
  const [request, setRequest] = useState(0);
  const [insetTop, setInsetTop] = useState<number | null>(null);

  const anchorRef = useCallback<AnchorRef>((anchor) => {
    let callback = refs.current.get(anchor);
    if (!callback) {
      callback = (node) => {
        if (node) nodes.current.set(anchor, node);
        else nodes.current.delete(anchor);
      };
      refs.current.set(anchor, callback);
    }
    return callback;
  }, []);

  const focusAnchor = useCallback((anchor: DetailAnchor) => {
    pending.current = anchor;
    setRequest((n) => n + 1);
  }, []);

  useEffect(() => {
    const anchor = pending.current;
    if (!anchor || !loaded || insetTop === null) return;
    if (tab !== (anchor === 'routines' ? 'uso' : 'mantenimiento')) return;
    pending.current = null;
    const node = nodes.current.get(anchor);
    const content = scroll.current?.getInnerViewRef();
    if (!node || !content) return;
    node.measureLayout(content, (_x, y) => {
      scroll.current?.scrollTo({ y: Math.max(0, y - insetTop - theme.space[4]), animated: !reduced });
    });
  }, [request, tab, loaded, insetTop, reduced, theme]);

  return { scroll, anchorRef, focusAnchor, setInsetTop };
}

/**
 * The height the header covers at the top of the screen. On iOS the header
 * is see-through and the content scrolls under it: a safe-area provider of
 * the screen's own reads the status bar and the navigation bar together. On
 * Android the header sits above the screen, so it is 0.
 */
function TopInsetProbe({ onChange }: { onChange: (top: number) => void }) {
  return (
    <SafeAreaProvider style={styles.probe}>
      <ReportTop onChange={onChange} />
    </SafeAreaProvider>
  );
}

function ReportTop({ onChange }: { onChange: (top: number) => void }) {
  const { top } = useSafeAreaInsets();
  useEffect(() => onChange(top), [top, onChange]);
  return null;
}

/**
 * One of the three tiles under the hero (PR #54): an icon, a big light
 * number (or, for Estado, the status word in red when something is due) and
 * a caption. Each one taps: Kilometraje opens update-mileage, Estado and Uso
 * scroll to their section.
 */
function Tile({
  icon,
  value,
  caption,
  word = false,
  tone = 'ink',
  label,
  hint,
  onPress,
  testID,
}: {
  icon: IconName;
  value: string;
  caption: string;
  /** Estado's tile: a word in the body size, not a number. */
  word?: boolean;
  tone?: Extract<TextTone, 'ink' | 'overdue'>;
  label?: string;
  hint: string;
  onPress: () => void;
  testID: string;
}) {
  const { pressed, pressHandlers } = usePressed();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label ?? `${value}, ${caption}`}
      accessibilityHint={hint}
      onPress={onPress}
      style={styles.tileSlot}
      {...pressHandlers}
    >
      <PressScale pressed={pressed} style={styles.tileSlot}>
        <View style={styles.tile}>
          <Icon name={icon} size="stat" tone="ink" fixed />
          {word ? (
            <Text step="body" weight={500} tone={tone} numberOfLines={1} adjustsFontSizeToFit style={styles.tileValue}>
              {value}
            </Text>
          ) : (
            <Text step="title2" weight={300} numberOfLines={1} adjustsFontSizeToFit style={[styles.tileValue, styles.tileNumber]}>
              {value}
            </Text>
          )}
          <Text step="caption" weight={500} tone="muted" numberOfLines={1} style={styles.tileCaption}>
            {caption}
          </Text>
        </View>
      </PressScale>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  section: {
    paddingHorizontal: theme.space[4],
  },
  body: {
    gap: theme.space[5],
    paddingHorizontal: theme.space[4],
    paddingBottom: theme.space[6],
  },
  headerTitle: {
    alignItems: 'center',
  },
  hero: {
    height: HERO_HEIGHT,
    marginTop: -theme.space[2],
    overflow: 'hidden',
  },
  tiles: {
    flexDirection: 'row',
    gap: theme.space[2.5],
  },
  tileSlot: {
    flex: 1,
  },
  tile: {
    flexGrow: 1,
    padding: theme.space[3.5],
    borderRadius: theme.radius['3xl'],
    borderCurve: 'continuous',
    backgroundColor: theme.colors.surface,
    boxShadow: theme.shadow.card,
  },
  tileValue: {
    marginTop: theme.space[2],
  },
  tileNumber: {
    fontVariant: ['tabular-nums'],
  },
  tileCaption: {
    marginTop: theme.space[1.5],
  },
  probe: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    pointerEvents: 'none',
  },
}));
