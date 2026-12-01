import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { Icon, type IconName } from '@/ui/icon';
import { PressScale, usePressed } from '@/ui/press';
import { Text } from '@/ui/text';

import { modeOptions, type EstimatesMode } from './estimates-logic';

/**
 * Estimados' «Estimar precio / Chat de Seibi» switch, as PR #54 draws it: two
 * options with their icon on the garage control's fill; the chosen one is
 * inverse (ink fill), the other muted. A radio group for VoiceOver and
 * TalkBack. At accessibility text sizes the options stack.
 */
export function ModeSwitch({ value, onChange, testID }: { value: EstimatesMode; onChange: (mode: EstimatesMode) => void; testID: string }) {
  const { t } = useTranslation();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t('estimates.mode.label')} style={styles.track} testID={testID}>
      {modeOptions(t).map((option) => (
        <ModeOption
          key={option.value}
          label={option.label}
          icon={option.icon}
          selected={option.value === value}
          onPress={() => onChange(option.value)}
          testID={`${testID}-${option.value}`}
        />
      ))}
    </View>
  );
}

function ModeOption({
  label,
  icon,
  selected,
  onPress,
  testID,
}: {
  label: string;
  icon: IconName;
  selected: boolean;
  onPress: () => void;
  testID: string;
}) {
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ selected });
  const tone = selected ? 'onInverse' : 'muted';
  return (
    <PressScale pressed={pressed} style={styles.grow}>
      <Pressable
        testID={testID}
        accessibilityRole="radio"
        accessibilityLabel={label}
        accessibilityState={{ checked: selected }}
        onPress={onPress}
        style={styles.option}
        {...pressHandlers}
      >
        <Icon name={icon} size="option" tone={tone} />
        <Text step="subhead" weight={500} tone={tone} style={styles.label}>
          {label}
        </Text>
      </Pressable>
    </PressScale>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  track: {
    flexDirection: rt.fontScale >= theme.largeTextScale ? 'column' : 'row',
    padding: theme.space[1],
    gap: theme.space[1],
    borderRadius: theme.radius.xl,
    borderCurve: 'continuous',
    backgroundColor: theme.garage.control,
  },
  // Side by side, the two options share the track evenly (the PWA's `flex-1`); stacked, each takes its own height.
  grow: rt.fontScale >= theme.largeTextScale ? {} : { flex: 1 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space[2],
    minHeight: theme.size.target,
    paddingHorizontal: theme.space[3],
    paddingVertical: theme.space[2],
    borderRadius: theme.radius.lg,
    borderCurve: 'continuous',
    variants: {
      selected: {
        true: { backgroundColor: theme.colors.inverse },
        false: {},
      },
    },
  },
  label: {
    flexShrink: 1,
  },
}));
