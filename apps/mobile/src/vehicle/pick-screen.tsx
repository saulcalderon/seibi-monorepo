import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useMakes, useModels } from '@/data/vpic/queries';
import { localModels, POPULAR_BRANDS } from '@/data/vpic/schemas';
import { groupOptions, PickerList, type PickerItem } from '@/ui/picker';
import { deliverPick, type PickKind } from '@/vehicle/picker-channel';
import { exactOption, filterOptions, fold } from '@/vehicle/search';

type Params = { kind?: PickKind; value?: string; brand?: string };
type Row = Parameters<typeof groupOptions>[0][number];

/**
 * The list of makes, or of a make's models, pushed inside the stack that
 * asked (the car form's `vehicle/pick`, the first run's `onboarding/pick`),
 * with the system's search bar. They come from NHTSA vPIC; a make or model
 * it doesn't list (Hilux, NP300) is typed in the search and taken with
 * «Usar “…”».
 */
export function PickScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<Params>();
  const kind: PickKind = params.kind === 'model' ? 'model' : 'brand';
  const current = params.value ?? '';
  const brand = params.brand ?? '';
  const [query, setQuery] = useState('');

  const makes = useMakes(kind === 'brand');
  const models = useModels(kind === 'model' ? brand : '');

  const choose = (value: string) => {
    deliverPick(kind, value);
    router.back();
  };
  const option = (label: string, extra: Partial<Extract<Row, { type: 'option' }>> = {}): Row => ({
    type: 'option',
    key: `option-${label}`,
    label,
    selected: fold(label) === fold(current) && current.length > 0,
    spoken: fold(label) === fold(current) && current.length > 0 ? t('picker.chosen', { value: label }) : label,
    onPress: () => choose(label),
    testID: `pick-option-${label}`,
    ...extra,
  });
  const typed = query.trim();
  const custom = (options: readonly string[]): Row[] =>
    typed && !exactOption(options, typed)
      ? [option(typed, { key: 'custom', label: t('picker.use', { value: typed }), spoken: t('picker.useSpoken', { value: typed }), custom: true, selected: false, onPress: () => choose(typed), testID: 'pick-custom' })]
      : [];

  let title: string;
  let placeholder: string;
  let rows: Row[];
  if (kind === 'brand') {
    title = t('vehicleForm.brand');
    placeholder = t('picker.searchBrand');
    const all = makes.data ?? POPULAR_BRANDS;
    if (!typed) {
      rows = [
        { type: 'header', key: 'popular', title: t('picker.popular') },
        ...POPULAR_BRANDS.map((name) => option(name, { key: `popular-${name}` })),
        ...(makes.data ? [{ type: 'header', key: 'all', title: t('picker.allBrands') } as const, ...makes.data.map((name) => option(name))] : []),
        ...(makes.isError ? [{ type: 'note', key: 'failed', text: t('picker.failed') } as const] : []),
      ];
    } else {
      rows = [...filterOptions(all, typed).map((name) => option(name)), ...custom(all)];
    }
  } else {
    title = t('vehicleForm.model');
    placeholder = t('picker.searchModel');
    // The ones sold here show at once, and alone when the catalog can't be reached.
    const all = models.data ?? localModels(brand);
    const ready = brand.trim().length > 1;
    const listed = filterOptions(all, typed).map((name) => option(name));
    rows = [
      ...(listed.length && !typed ? [{ type: 'header', key: 'models', title: t('picker.models', { brand }) } as const] : []),
      ...listed,
      ...custom(all),
      // Under the list, where someone who didn't find theirs ends up.
      { type: 'note', key: 'hint', text: ready && !models.isError ? t('vehicleForm.modelHint') : models.isError ? t('picker.failed') : t('picker.typeIt') },
    ];
  }

  return (
    <>
      <PickerList testID={`pick-${kind}`} items={groupOptions(rows) as PickerItem[]} />
      <Stack.Screen options={{ title }} />
      <Stack.SearchBar
        placeholder={placeholder}
        onChangeText={(event) => setQuery(event.nativeEvent.text)}
        onCancelButtonPress={() => setQuery('')}
        autoCapitalize="words"
        autoFocus
        hideWhenScrolling={false}
        // The bar stays while searching: an iOS search that hid it shows it
        // again when it closes, and picking pops the picker with the search
        // still open, so the bar would show up on the screen below (the
        // first run's Vehicle step has none).
        hideNavigationBar={false}
        cancelButtonText={t('picker.cancel')}
      />
    </>
  );
}
