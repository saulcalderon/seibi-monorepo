import { GlassView, isGlassEffectAPIAvailable } from 'expo-glass-effect';
import { useRouter } from 'expo-router';
import type { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import Animated, { LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { useGarage } from '@/data/garage/use-garage';
import { dueItems } from '@/reminders/due';
import { fadeUp } from '@/theme/scene';
import { motion, size, space } from '@/theme/tokens';
import { Icon, type IconName } from '@/ui/icon';
import { PressScale, usePressed } from '@/ui/press';
import { Text } from '@/ui/text';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const TABS = {
  '(home)': { key: 'home', icon: 'home', testID: 'tab-home' },
  '(fleet)': { key: 'fleet', icon: 'vehicle', testID: 'tab-fleet' },
  '(reminders)': { key: 'reminders', icon: 'reminders', testID: 'tab-reminders' },
  '(estimates)': { key: 'estimates', icon: 'assistant', testID: 'tab-estimates' },
} as const satisfies Record<string, { key: string; icon: IconName; testID: string }>;

/** How far the bar sits above the bottom of the window. */
export function tabBarBottom(bottomInset: number) {
  return Math.max(bottomInset - space[2], space[4]);
}

/** What a tab's screen leaves clear at its end: the bar, the gap under it and one over it. */
export function tabBarRoom(bottomInset: number) {
  return tabBarBottom(bottomInset) + size.tabBar + space[6];
}

/**
 * The floating bar: the four tabs in a pill and the [+] beside it, at the
 * same height, so the [+] never covers a row. The open tab shows its name;
 * the others are icons that say theirs to VoiceOver and TalkBack. A red dot
 * on Avisos says something is overdue. Tapping the open tab goes back to its
 * first screen, as the system's bar does.
 */
export function TabBar({ state, emitter, navigateToTab }: TabBarProps) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const router = useRouter();
  const { vehicles } = useGarage();
  const overdue = vehicles.some((v) => dueItems(v).some((i) => i.status === 'overdue'));
  return (
    <View pointerEvents="box-none" style={styles.place}>
      <View pointerEvents="none" style={[styles.fade, { backgroundImage: fadeUp(theme.colors.bg) }]} />
      <Surface style={styles.bar}>
        <View accessibilityRole="tablist" style={styles.tabs}>
          {state.routes.map((route, index) => {
            const tab = TABS[route.name as keyof typeof TABS];
            if (!tab) return null;
            const on = state.index === index;
            const label = t(`tabs.${tab.key}`);
            const dot = tab.key === 'reminders' && overdue;
            return (
              <Tab
                key={route.key}
                testID={tab.testID}
                icon={tab.icon}
                label={label}
                spoken={dot ? t('tabs.remindersOverdue') : label}
                on={on}
                dot={dot}
                onPress={() => {
                  const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                  if (!on && !event.defaultPrevented) navigateToTab(route.key);
                }}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              />
            );
          })}
        </View>
      </Surface>
      <AddButton label={t('shell.actions')} onPress={() => router.push('/actions')} />
    </View>
  );
}

/** Liquid Glass on iOS 26; a near-solid white pill elsewhere. */
function Surface({ style, children }: { style: object; children: ReactNode }) {
  return isGlassEffectAPIAvailable() ? (
    <GlassView glassEffectStyle="regular" style={[styles.glass, style]}>
      {children}
    </GlassView>
  ) : (
    <View style={[styles.solid, style]}>{children}</View>
  );
}

function Tab({
  icon,
  label,
  spoken,
  on,
  dot,
  onPress,
  onLongPress,
  testID,
}: {
  icon: IconName;
  label: string;
  spoken: string;
  on: boolean;
  dot: boolean;
  onPress: () => void;
  onLongPress: () => void;
  testID: string;
}) {
  const reduced = useReducedMotion();
  styles.useVariants({ on });
  return (
    <Pressable testID={testID} accessibilityRole="tab" accessibilityLabel={spoken} accessibilityState={{ selected: on }} onPress={onPress} onLongPress={onLongPress}>
      <Animated.View layout={reduced ? undefined : LinearTransition.duration(motion.tab)} style={styles.tab}>
        <View>
          <Icon name={icon} size="nav" tone={on ? 'ink' : 'muted'} fixed />
          {dot ? <View style={styles.dot} /> : null}
        </View>
        {on ? (
          <Text step="subhead" weight={600} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {label}
          </Text>
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

/** The [+]: what you can record or plan, from anywhere. */
function AddButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { pressed, pressHandlers } = usePressed();
  return (
    <Pressable testID="open-actions" accessibilityRole="button" accessibilityLabel={label} onPress={onPress} {...pressHandlers}>
      <PressScale pressed={pressed}>
        <View style={styles.add}>
          <Icon name="add" size="lg" tone="onInverse" fixed />
        </View>
      </PressScale>
    </Pressable>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  place: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space[2.5],
    paddingHorizontal: theme.space[4],
    paddingTop: theme.space[6],
    paddingBottom: tabBarBottom(rt.insets.bottom),
  },
  // The screen's content fades into its ground under the bar.
  fade: {
    ...StyleSheet.absoluteFillObject,
  },
  bar: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: theme.size.tabBar,
    justifyContent: 'center',
    paddingHorizontal: theme.space[2],
    borderRadius: theme.radius.pill,
  },
  glass: {},
  solid: {
    backgroundColor: theme.colors.surface,
    boxShadow: theme.shadow.float,
  },
  tabs: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space[1.5],
    minHeight: theme.size.chip,
    minWidth: theme.size.control.lg,
    paddingHorizontal: theme.space[3],
    borderRadius: theme.radius.pill,
    variants: {
      // A fill in both states: on Android a rounded view with none is flattened, and then drawn square (docs/DESIGN.md → Corners on Android).
      on: { true: { backgroundColor: theme.colors.surface3 }, false: { backgroundColor: 'transparent' } },
    },
  },
  dot: {
    position: 'absolute',
    right: -theme.space[0.5],
    top: -theme.space[0.5],
    width: theme.size.alertDot,
    height: theme.size.alertDot,
    borderRadius: theme.radius.pill,
    borderWidth: theme.size.border.focus,
    borderColor: theme.colors.surface,
    backgroundColor: theme.colors.overdue,
  },
  add: {
    width: theme.size.tabBar,
    height: theme.size.tabBar,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.inverse,
    boxShadow: theme.shadow.float,
  },
}));
