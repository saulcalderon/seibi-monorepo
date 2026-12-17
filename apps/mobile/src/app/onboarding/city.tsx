import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, TextInput, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { errorMessage } from '@/data/errors';
import { COUNTRIES, countryName, type Country } from '@/data/profile/countries';
import { useUpdateProfile } from '@/data/profile/queries';
import { cityOptions, ownCity } from '@/onboarding/cities';
import { canContinueCity, CITY_MAX } from '@/onboarding/flow';
import { useFirstRun, useStep } from '@/onboarding/state';
import { ContinueButton, FirstRunStep } from '@/onboarding/step';
import { Card } from '@/ui/card';
import { Chip } from '@/ui/chip';
import { Icon } from '@/ui/icon';
import { usePressed } from '@/ui/press';
import { Text } from '@/ui/text';
import { fold } from '@/vehicle/search';

/** «¿En qué ciudad estás?» (`profiles.country`, `profiles.city`): prices change with it. A city not listed is typed by hand. */
export default function CityStep() {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const { car, country, setCountry, city, setCity } = useFirstRun();
  const { advance } = useStep('city');
  const update = useUpdateProfile();
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const own = ownCity(country, query);
  const listed = cityOptions(country, query, city);

  const choose = (next: string) => {
    setCity(next);
    setQuery('');
    setError(null);
  };
  const chooseCountry = (next: Country) => {
    if (next === country) return;
    setCountry(next);
    choose('');
  };
  const next = () => {
    setError(null);
    update.mutateAsync({ country, city }).then(() => advance(), (cause: unknown) => setError(errorMessage(cause, t)));
  };

  return (
    <FirstRunStep
      step="city"
      title={t('onboarding.city.title')}
      body={t('onboarding.city.body')}
      paint={car.color}
      error={error}
      footer={<ContinueButton step="city" disabled={!canContinueCity(city)} loading={update.isPending} onPress={next} />}
    >
      <View style={styles.countries} accessibilityRole="radiogroup" accessibilityLabel={t('onboarding.city.country')}>
        {COUNTRIES.map((c) => (
          <Chip key={c.id} radio testID={`first-run-country-${c.id}`} label={countryName(c.id, t)} selected={country === c.id} onPress={() => chooseCountry(c.id)} />
        ))}
      </View>
      <View style={styles.search}>
        <Icon name="search" size="md" tone="muted" />
        <TextInput
          testID="first-run-city-search"
          accessibilityLabel={t('onboarding.city.search')}
          placeholder={t('onboarding.city.search')}
          placeholderTextColor={theme.colors.subtle}
          selectionColor={theme.colors.accent}
          cursorColor={theme.colors.accent}
          value={query}
          onChangeText={setQuery}
          maxLength={CITY_MAX}
          autoCapitalize="words"
          autoCorrect={false}
          textContentType="addressCity"
          returnKeyType="done"
          onSubmitEditing={() => {
            const first = listed[0] ?? own;
            if (query && first) choose(first);
          }}
          style={styles.input}
        />
      </View>
      <Card style={styles.list} accessibilityRole="radiogroup">
        {listed.map((name, i) => (
          <Fragment key={name}>
            {i > 0 ? <View style={styles.line} /> : null}
            <City name={name} selected={fold(name) === fold(city)} onPress={() => choose(name)} testID={`first-run-city-${i}`} />
          </Fragment>
        ))}
        {own ? (
          <>
            {listed.length > 0 ? <View style={styles.line} /> : null}
            <City name={t('picker.use', { value: own })} selected={false} onPress={() => choose(own)} testID="first-run-city-own" />
          </>
        ) : null}
        {listed.length === 0 && !own ? (
          <Text tone="muted" style={styles.nothing}>
            {t('onboarding.city.nothing')}
          </Text>
        ) : null}
      </Card>
    </FirstRunStep>
  );
}

function City({ name, selected, onPress, testID }: { name: string; selected: boolean; onPress: () => void; testID: string }) {
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ pressed, selected });
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={name} onPress={onPress} style={styles.city} {...pressHandlers}>
      <Icon name="location" size="md" tone={selected ? 'accent' : 'muted'} />
      <Text step="headline" weight={selected ? 600 : 500} style={styles.grow}>
        {name}
      </Text>
      <View style={styles.mark}>{selected ? <Icon name="check" size="xs" tone="onInverse" fixed /> : null}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  countries: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space[2],
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2.5],
    minHeight: theme.size.control.lg,
    paddingHorizontal: theme.space[4.5],
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface,
    boxShadow: theme.shadow.card,
  },
  input: {
    flex: 1,
    paddingVertical: theme.space[3],
    fontSize: theme.type.body.fontSize,
    fontFamily: theme.fonts.sans[400],
    color: theme.colors.ink,
  },
  list: {
    overflow: 'hidden',
  },
  city: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[3],
    minHeight: theme.size.field,
    paddingHorizontal: theme.space[4],
    paddingVertical: theme.space[2],
    variants: {
      pressed: { true: { backgroundColor: theme.colors.surface2 }, false: {} },
    },
  },
  grow: {
    flex: 1,
  },
  mark: {
    width: theme.size.icon.xl,
    height: theme.size.icon.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.pill,
    variants: {
      selected: { true: { backgroundColor: theme.colors.inverse }, false: { backgroundColor: theme.colors.surface } },
    },
  },
  line: {
    height: theme.size.border.thin,
    marginLeft: theme.space[12],
    marginRight: theme.space[4],
    backgroundColor: theme.colors.line,
  },
  nothing: {
    padding: theme.space[4],
  },
}));
