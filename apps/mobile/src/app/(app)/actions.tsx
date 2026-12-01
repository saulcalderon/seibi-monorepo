import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { ScopedTheme, StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Icon, type IconName } from '@/ui/icon';
import { PressScale, usePressed } from '@/ui/press';
import { SheetTitle } from '@/ui/sheet';
import { Text } from '@/ui/text';

/** The actions, in the PWA's order. The first one leads, across the whole row. */
const ACTIONS: { key: 'service' | 'mileage' | 'appointment'; icon: IconName; href: Href; testID: string }[] = [
  { key: 'service', icon: 'service', href: '/record-service', testID: 'action-record-service' },
  { key: 'mileage', icon: 'mileage', href: '/update-mileage', testID: 'action-update-mileage' },
  { key: 'appointment', icon: 'addAppointment', href: '/schedule-appointment', testID: 'action-schedule-appointment' },
];

/**
 * The actions sheet the [+] opens (the PWA's quick actions, with PR #54's
 * garage look): what you can record or plan from anywhere, as a grid whose
 * first action leads on `inverse`. It draws on the `garage` palette in
 * light and on night in night, as Inicio does.
 *
 * Picking an action swaps this sheet for that action's own
 * (`router.replace`). On iOS react-native-screens dismisses this sheet and
 * presents the next one in the dismissal's completion, so the next sheet
 * opens only once this one has left: what the PWA's `onExited` does.
 */
export default function ActionsSheet() {
  const { rt } = useUnistyles();
  return (
    <ScopedTheme name={rt.themeName === 'dark' ? 'dark' : 'garage'}>
      <QuickActions />
    </ScopedTheme>
  );
}

function QuickActions() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View testID="actions-sheet" style={styles.sheet}>
      <SheetTitle>{t('actions.title')}</SheetTitle>
      <View style={styles.grid}>
        {ACTIONS.map((action, i) => (
          <QuickAction
            key={action.key}
            testID={action.testID}
            lead={i === 0}
            icon={action.icon}
            title={t(`actions.${action.key}.title`)}
            body={t(`actions.${action.key}.body`)}
            onPress={() => router.replace(action.href)}
          />
        ))}
      </View>
    </View>
  );
}

/**
 * One action: the lead is a row on `inverse` with a translucent icon circle;
 * the rest are surface cards, the icon above the words. Each shrinks to 97 %
 * on press (the kit's press scale, still with Reduce Motion on).
 */
function QuickAction({
  lead,
  icon,
  title,
  body,
  onPress,
  testID,
}: {
  lead: boolean;
  icon: IconName;
  title: string;
  body: string;
  onPress: () => void;
  testID: string;
}) {
  const { pressed, pressHandlers } = usePressed();
  styles.useVariants({ lead });
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${body}`}
      onPress={onPress}
      style={styles.cell}
      {...pressHandlers}
    >
      <PressScale pressed={pressed} style={styles.grow}>
        <View style={styles.card}>
          <View style={styles.circle}>
            <Icon name={icon} size="quick" tone={lead ? 'onInverse' : 'ink'} fixed />
          </View>
          <View style={styles.words}>
            <Text step="subhead" weight={500} tone={lead ? 'onInverse' : 'ink'}>
              {title}
            </Text>
            <Text step="footnote" tone={lead ? 'onInverseMuted' : 'muted'}>
              {body}
            </Text>
          </View>
        </View>
      </PressScale>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  sheet: {
    gap: theme.space[4],
    paddingHorizontal: theme.space[4],
    paddingTop: theme.space[6],
    // iOS sizes a fitted sheet above the home indicator already; Android's reaches the screen's edge.
    paddingBottom: (process.env.EXPO_OS === 'ios' ? 0 : rt.insets.bottom) + theme.space[6],
    // Garage's background (`--g-bg`), under the sheet's own.
    backgroundColor: theme.colors.bg,
  },
  // Two columns (`grid-cols-2 gap-2.5`); from the large text sizes, one.
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space[2.5],
  },
  cell: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: rt.fontScale >= theme.largeTextScale ? '100%' : '40%',
    variants: {
      lead: { true: { flexBasis: '100%' }, false: {} },
    },
  },
  grow: {
    flexGrow: 1,
  },
  card: {
    flexGrow: 1,
    gap: theme.space[3],
    padding: theme.space[3.5],
    borderRadius: theme.radius['3xl'],
    borderCurve: 'continuous',
    variants: {
      lead: {
        true: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.inverse },
        false: {
          alignItems: 'flex-start',
          minHeight: theme.size.quickAction,
          backgroundColor: theme.colors.surface,
          boxShadow: theme.shadow.card,
        },
      },
    },
  },
  circle: {
    width: theme.size.tile.md,
    height: theme.size.tile.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.pill,
    variants: {
      lead: {
        true: { backgroundColor: theme.colors.onInverseSoft },
        false: { backgroundColor: theme.garage.control },
      },
    },
  },
  words: {
    flexShrink: 1,
    gap: theme.space[0.5],
  },
}));
