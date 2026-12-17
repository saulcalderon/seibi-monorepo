import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Icon, type IconName } from './icon';
import { PressScale, usePressed } from './press';
import { Text } from './text';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  /** A count after the label (filters: «Por vencer 3»). */
  count?: number;
  /** In a set where only one can be on, chips are radios. */
  radio?: boolean;
  /**
   * A status dot after the label (a Maintenance task that is due, on the
   * Service form). It is drawn only while the chip is off; say what it means
   * in `accessibilityLabel`, since a colour is never the only signal.
   */
  dot?: 'soon' | 'overdue';
  /** Spoken label; defaults to the label and the count. */
  accessibilityLabel?: string;
  /** Fades the chip and ignores presses (Estimados' task chips while a request runs). */
  disabled?: boolean;
  /** On a white sheet or card the chip takes the soft fill; on the screen it is white and lifted. */
  onCard?: boolean;
  testID?: string;
}

/**
 * A pill for filters and choices: white on the screen, soft on a card.
 * Selected, it turns black with a check (in place of its icon); the state is
 * also spoken, so colour is never the only signal.
 */
export function Chip({ label, selected = false, onPress, icon, count, radio = false, dot, accessibilityLabel, disabled = false, onCard = false, testID }: ChipProps) {
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ selected, disabled, onCard });
  const tone = selected ? 'onInverse' : 'ink';
  return (
    <Pressable
      testID={testID}
      accessibilityRole={radio ? 'radio' : 'button'}
      accessibilityLabel={accessibilityLabel ?? (count == null ? label : `${label}, ${count}`)}
      accessibilityState={radio ? { checked: selected, disabled } : { selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      {...pressHandlers}
    >
      <PressScale pressed={pressed && !disabled}>
        <View style={styles.chip}>
          {icon ? <Icon name={selected && !radio ? 'check' : icon} size="quick" tone={tone} /> : null}
          <Text step="subhead" weight={600} tone={tone}>
            {label}
          </Text>
          {dot && !selected ? <View style={[styles.dot, dot === 'overdue' ? styles.dotOverdue : styles.dotSoon]} /> : null}
          {count != null ? (
            // The testID sits on a plain wrapper: on the badge it would keep Fabric from flattening it,
            // and hide the Android bug a flow checks for (docs/DESIGN.md → Corners on Android).
            <View style={styles.countSlot} testID={testID ? `${testID}-count` : undefined}>
              <View style={styles.count}>
                <Text step="caption" numeric tone={tone}>
                  {count}
                </Text>
              </View>
            </View>
          ) : null}
        </View>
      </PressScale>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2],
    minHeight: theme.size.chip,
    paddingHorizontal: theme.space[4],
    paddingVertical: theme.space[1],
    borderRadius: theme.radius.pill,
    variants: {
      disabled: { true: { opacity: theme.opacity.disabled }, false: {} },
      selected: {
        true: { backgroundColor: theme.colors.inverse },
        false: { backgroundColor: theme.colors.surface, boxShadow: theme.shadow.card },
      },
      onCard: { true: {}, false: {} },
    },
    compoundVariants: [{ onCard: true, selected: false, styles: { backgroundColor: theme.colors.surface3, boxShadow: undefined } }],
  },
  dot: {
    width: theme.size.dot,
    height: theme.size.dot,
    borderRadius: theme.radius.pill,
  },
  dotSoon: {
    backgroundColor: theme.colors.soon,
  },
  dotOverdue: {
    backgroundColor: theme.colors.overdue,
  },
  countSlot: {
    marginLeft: theme.space[0.5],
  },
  count: {
    paddingHorizontal: theme.space[1.5],
    borderRadius: theme.radius.pill,
    variants: {
      // A fill in both states: on Android a rounded view with no fill at mount is flattened away, and
      // when a fill appears later it is drawn square (docs/DESIGN.md → Corners on Android).
      selected: { true: { backgroundColor: theme.colors.inverse }, false: { backgroundColor: theme.colors.surface3 } },
    },
  },
}));
