import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { byUrgency } from '@/data/garage/derive';
import { useGarage } from '@/data/garage/use-garage';
import { useActiveVehicle } from '@/data/preferences/store';
import { ScreenTitle } from '@/shell/screen-title';
import { TabScroll } from '@/shell/tab-scroll';
import { Button, IconButton } from '@/ui/button';
import { EmptyCard } from '@/ui/empty-card';
import { Skeleton, SkeletonGroup } from '@/ui/feedback';
import { TextField } from '@/ui/fields';
import { Text } from '@/ui/text';
import { CarStage } from '@/vehicle/car-stage';
import { ActiveCarCard, AddCarStage, CarRow, WithdrawnVehicles } from '@/vehicle/fleet-cards';
import { EMPTY_SEGMENTS } from '@/vehicle/platform';
import { matchesVehicle } from '@/vehicle/search';

/** A search field helps from this many cars on; with fewer they all fit on screen. */
const SEARCH_FROM = 5;

/**
 * Mi flota: the active car on its platform, the others under it by what
 * they need most, and the place for the next one. Each opens its Ficha.
 * Cars withdrawn in the last 30 days wait at the end to be restored.
 */
export default function FleetScreen() {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const { width } = useWindowDimensions();
  const router = useRouter();
  const garage = useGarage();
  const { active } = useActiveVehicle(garage.vehicles);
  const [query, setQuery] = useState('');
  const [showWithdrawn, setShowWithdrawn] = useState(false);
  const add = () => router.push('/vehicle/new');
  const open = (id: string) => router.push(`/vehicle/${id}`);

  const total = garage.vehicles.length;
  const searching = total >= SEARCH_FROM && query.trim() !== '';
  const others = garage.vehicles.filter((v) => v.id !== active?.id).sort(byUrgency);
  const found = searching ? garage.vehicles.filter((v) => matchesVehicle(v, query)).sort(byUrgency) : others;
  const card = width - theme.space[4] * 2;

  return (
    <TabScroll testID="fleet-screen" sky={0.5} paint={active?.color} onRefresh={garage.refetch} refreshing={garage.isFetching} keyboardShouldPersistTaps="handled">
      <ScreenTitle testID="fleet-title" title={t('tabs.fleet')} action={<IconButton testID="fleet-add" icon="add" variant="secondary" label={t('fleet.add')} onPress={add} />} />
      {garage.isLoading ? (
        <View style={styles.list}>
          <SkeletonGroup>
            <Skeleton width="100%" height={card} round="3xl" />
          </SkeletonGroup>
        </View>
      ) : garage.isError && total === 0 ? (
        <View style={styles.state}>
          <EmptyCard
            alert
            testID="fleet-error"
            icon="info"
            title={t('fleet.error')}
            body={t('feedback.checkConnection')}
            action={{ label: t('feedback.retry'), onPress: garage.refetch, testID: 'fleet-error-retry' }}
          />
        </View>
      ) : total === 0 ? (
        <View testID="fleet-empty">
          <View style={styles.emptyStage}>
            <CarStage vehicle={null} segments={EMPTY_SEGMENTS} width={width} />
          </View>
          <View style={styles.emptyWords}>
            <Text step="title1" family="display" align="center" heading>
              {t('fleet.empty.title')}
            </Text>
            <Text tone="muted" align="center">
              {t('fleet.empty.body')}
            </Text>
          </View>
          <View style={styles.list}>
            <Button testID="fleet-add-first" size="lg" block label={t('fleet.add')} onPress={add} />
          </View>
        </View>
      ) : (
        <View style={styles.list}>
          {total >= SEARCH_FROM ? (
            <TextField
              testID="fleet-search"
              label={t('fleet.search')}
              value={query}
              onChangeText={setQuery}
              placeholder={t('fleet.searchPlaceholder')}
              autoCapitalize="none"
              autoCorrect={false}
              clearButtonMode="while-editing"
              returnKeyType="search"
            />
          ) : null}
          {active && !searching ? <ActiveCarCard vehicle={active} width={card} onPress={() => open(active.id)} testID="fleet-vehicle-0" /> : null}
          {found.map((vehicle, i) => (
            <CarRow key={vehicle.id} vehicle={vehicle} onPress={() => open(vehicle.id)} testID={`fleet-vehicle-${searching ? i : i + 1}`} />
          ))}
          {searching && found.length === 0 ? (
            <EmptyCard
              testID="fleet-no-results"
              icon="search"
              title={t('fleet.noResults.title')}
              body={t('fleet.noResults.query', { query: query.trim() })}
              secondary={{ label: t('fleet.noResults.showAll'), onPress: () => setQuery(''), testID: 'fleet-show-all' }}
            />
          ) : null}
        </View>
      )}
      {total === 1 ? <AddCarStage width={width} onPress={add} /> : null}
      <WithdrawnVehicles vehicles={garage.withdrawn} open={showWithdrawn} onToggle={() => setShowWithdrawn((o) => !o)} />
    </TabScroll>
  );
}

const styles = StyleSheet.create((theme) => ({
  list: {
    gap: theme.space[3],
    paddingTop: theme.space[3],
    paddingHorizontal: theme.space[4],
  },
  state: {
    paddingTop: theme.space[16],
    paddingHorizontal: theme.space[4],
  },
  emptyStage: {
    paddingVertical: theme.space[8],
  },
  emptyWords: {
    alignItems: 'center',
    gap: theme.space[1],
    paddingHorizontal: theme.space[6],
    paddingBottom: theme.space[3],
  },
}));
