import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { LIGHT_PAINTS, PAINT_CODES, type PaintCode } from '@/lib/paint';
import { paintHex } from '@/theme/scene';
import { Icon } from '@/ui/icon';
import { PressScale, usePressed } from '@/ui/press';
import { Text } from '@/ui/text';

/**
 * The car's paint: its name in large and the 13 swatches, one of a group.
 * The chosen one has a ring and a check, so colour is never the only signal.
 */
export function PaintPicker({ value, onChange, testID }: { value: PaintCode | null; onChange: (value: PaintCode) => void; testID?: string }) {
  const { t } = useTranslation();
  return (
    <View style={styles.stack}>
      <Text testID={testID ? `${testID}-name` : undefined} step="title1" family="display" align="center" tone={value ? 'ink' : 'subtle'}>
        {value ? t(`paint.${value}`) : t('vehicleForm.choosePaint')}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('vehicleForm.color')} style={styles.grid} testID={testID}>
        {PAINT_CODES.map((code) => (
          <Swatch key={code} code={code} label={t(`paint.${code}`)} selected={value === code} onPress={() => onChange(code)} testID={testID ? `${testID}-${code}` : undefined} />
        ))}
      </View>
    </View>
  );
}

function Swatch({ code, label, selected, onPress, testID }: { code: PaintCode; label: string; selected: boolean; onPress: () => void; testID?: string }) {
  const { theme } = useUnistyles();
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ selected });
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: selected }} onPress={onPress} {...pressHandlers}>
      <PressScale pressed={pressed}>
        {/* The ring always takes its room, so choosing never moves the grid. */}
        <View style={styles.ring}>
          <View style={[styles.swatch, { backgroundColor: paintHex(code) }]}>
            {selected ? <Icon name="check" size="sm" color={LIGHT_PAINTS.includes(code) ? theme.art.paintCheckOnLight : theme.art.paintCheckOnDark} fixed /> : null}
          </View>
        </View>
      </PressScale>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  stack: {
    gap: theme.space[4],
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: theme.space[1],
  },
  ring: {
    padding: theme.space[1],
    borderRadius: theme.radius.pill,
    borderWidth: theme.size.border.focus,
    variants: {
      selected: {
        true: { borderColor: theme.colors.ink },
        false: { borderColor: 'transparent' },
      },
    },
  },
  swatch: {
    width: theme.size.swatch,
    height: theme.size.swatch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.pill,
    borderWidth: theme.size.border.thin,
    borderColor: theme.art.paintRing,
  },
}));
