import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { formatNumber } from '@/lib/format';

import { Icon } from './icon';
import { PressScale, usePressed } from './press';
import { Text } from './text';

const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  [null, '0', 'delete'],
] as const;

/** Adds a digit to a typed whole number, or takes the last one away. No leading zeros, `max` digits at most. */
export function typed(value: string, key: string, max: number): string {
  if (key === 'delete') return value.slice(0, -1);
  return `${value}${key}`.replace(/^0+(?=\d)/, '').slice(0, max);
}

/**
 * A number pad drawn in the sheet, for the sheets that ask for one number:
 * the number stays in sight and nothing is hidden under a keyboard.
 * `onCard` on a white sheet; on the screen the keys are white.
 */
export function Keypad({ onKey, onCard = true, testID = 'keypad' }: { onKey: (key: string) => void; onCard?: boolean; testID?: string }) {
  return (
    <View style={styles.pad} testID={testID}>
      {ROWS.map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map((key, j) => (key === null ? <View key={`blank-${j}`} style={styles.slot} /> : <Key key={key} name={key} onCard={onCard} onPress={() => onKey(key)} testID={`${testID}-${key}`} />))}
        </View>
      ))}
    </View>
  );
}

function Key({ name, onCard, onPress, testID }: { name: string; onCard: boolean; onPress: () => void; testID: string }) {
  const { t } = useTranslation();
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ onCard, pressed });
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={name === 'delete' ? t('keypad.delete') : name} onPress={onPress} style={styles.slot} {...pressHandlers}>
      <PressScale pressed={pressed}>
        <View style={styles.key}>
          {name === 'delete' ? (
            <Icon name="backspace" size="nav" />
          ) : (
            <Text step="title2" family="display" maxFontSizeMultiplier={1.3}>
              {name}
            </Text>
          )}
        </View>
      </PressScale>
    </Pressable>
  );
}

/**
 * The number being typed, as large as it gets, with its unit. Empty, it
 * shows `placeholder` (the last known one) in a quiet tone.
 */
export function NumberReadout({ value, placeholder, unit, testID }: { value: string; placeholder: number | null; unit: string; testID?: string }) {
  const { t } = useTranslation();
  const number = value ? Number(value) : null;
  return (
    <View style={styles.readout} accessible accessibilityLiveRegion="polite" accessibilityLabel={number === null ? t('keypad.empty') : `${formatNumber(number)} ${unit}`}>
      <Text testID={testID} step="figure" family="display" numeric tone={number === null ? 'subtle' : 'ink'} numberOfLines={1} adjustsFontSizeToFit style={styles.number}>
        {formatNumber(number ?? placeholder ?? 0)}
      </Text>
      <Text step="title3" weight={500} tone="muted" style={styles.unit}>
        {unit}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  pad: {
    gap: theme.space[2],
  },
  row: {
    flexDirection: 'row',
    gap: theme.space[2],
  },
  slot: {
    flex: 1,
  },
  key: {
    minHeight: theme.size.control.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius['2xl'],
    borderCurve: 'continuous',
    variants: {
      onCard: {
        true: { backgroundColor: theme.colors.surface3 },
        false: { backgroundColor: theme.colors.surface, boxShadow: theme.shadow.card },
      },
      pressed: { true: {}, false: {} },
    },
    compoundVariants: [
      { onCard: true, pressed: true, styles: { backgroundColor: theme.scene.controlPressed } },
      { onCard: false, pressed: true, styles: { backgroundColor: theme.colors.surface2 } },
    ],
  },
  readout: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: theme.space[1],
  },
  number: {
    flexShrink: 1,
  },
  unit: {
    paddingBottom: theme.space[2.5],
  },
}));
