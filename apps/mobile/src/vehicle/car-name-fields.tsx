import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Icon } from '@/ui/icon';
import { PressScale, usePressed } from '@/ui/press';
import { Text } from '@/ui/text';

import type { PickKind } from './picker-channel';
import { usePicks } from './use-picks';

export interface CarName {
  brand: string;
  model: string;
}

/** «Marca» and «Modelo», side by side. Each opens its list; another make clears the model. */
export function CarNameFields({
  value,
  onChange,
  route,
  invalid,
  testID,
}: {
  value: CarName;
  onChange: (next: CarName) => void;
  route: '/vehicle/pick' | '/onboarding/pick';
  /** Which of the two is missing; its words go beside the form's button. */
  invalid?: { brand: boolean; model: boolean };
  testID: string;
}) {
  const { t } = useTranslation();
  const open = usePicks(route, (kind, picked) =>
    onChange(kind === 'brand' ? { brand: picked, model: picked === value.brand ? value.model : '' } : { ...value, model: picked }),
  );
  return (
    <View style={styles.stack}>
      <View style={styles.pair}>
        <NameField kind="brand" value={value.brand} invalid={Boolean(invalid?.brand)} onPress={() => open('brand', value)} testID={`${testID}-brand`} />
        {/* The model's list needs the make: without one, the make's list opens first. */}
        <NameField kind="model" value={value.model} invalid={Boolean(invalid?.model)} onPress={() => open(value.brand ? 'model' : 'brand', value)} testID={`${testID}-model`} />
      </View>
      {value.brand && !value.model ? (
        <Text step="footnote" tone="muted" style={styles.note}>
          {t('vehicleForm.modelNext')}
        </Text>
      ) : null}
    </View>
  );
}

function NameField({ kind, value, invalid, onPress, testID }: { kind: PickKind; value: string; invalid: boolean; onPress: () => void; testID: string }) {
  const { t } = useTranslation();
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ invalid });
  const label = t(`vehicleForm.${kind}`);
  const shown = value || t('vehicleForm.choose');
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${label}, ${shown}`} accessibilityHint={t('vehicleForm.pickHint')} onPress={onPress} style={styles.half} {...pressHandlers}>
      <PressScale pressed={pressed}>
        <View style={styles.field}>
          <View style={styles.words}>
            <Text step="footnote" weight={500} tone="muted">
              {label}
            </Text>
            <Text step="headline" weight={600} tone={value ? 'ink' : 'subtle'} numberOfLines={2}>
              {shown}
            </Text>
          </View>
          <Icon name="expand" size="sm" tone="muted" />
        </View>
      </PressScale>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme, rt) => {
  const large = rt.fontScale >= theme.largeTextScale;
  return {
    stack: {
      gap: theme.space[2],
    },
    pair: {
      flexDirection: large ? 'column' : 'row',
      gap: theme.space[2.5],
    },
    half: {
      flexGrow: 1,
      flexBasis: large ? 'auto' : 0,
    },
    field: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.space[2],
      minHeight: theme.size.field,
      paddingHorizontal: theme.space[4],
      paddingVertical: theme.space[2],
      borderRadius: theme.radius['2xl'],
      borderCurve: 'continuous',
      backgroundColor: theme.colors.surface,
      boxShadow: theme.shadow.card,
      borderWidth: theme.size.border.thin,
      variants: {
        invalid: { true: { borderColor: theme.colors.overdue }, false: { borderColor: theme.colors.surface } },
      },
    },
    words: {
      flex: 1,
    },
    note: {
      paddingHorizontal: theme.space[1],
    },
  };
});
