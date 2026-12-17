import { useState, type ReactNode, type Ref } from 'react';
import { RefreshControl, ScrollView, View, type ScrollViewInstance, type ScrollViewProps } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { KEYBOARD_DISMISS } from '@/ui/form';
import { Sky } from '@/ui/sky';

import { tabBarRoom } from './tab-bar';

/**
 * The body of every screen inside the tabs: the sky behind it, its content
 * clear of the status bar (a tab's first screen, which has no header) or of
 * the native header (`headed`), and room at its end for the floating bar.
 */
export function TabScroll({
  children,
  headed = false,
  paint,
  sky = 1,
  keyboardShouldPersistTaps,
  onRefresh,
  refreshing = false,
  ref,
  testID,
}: {
  children: ReactNode;
  /** Under a native header (a Vehicle, Perfil). */
  headed?: boolean;
  /** The active car's paint, which tints the sky. */
  paint?: string | null;
  /** How strong the sky is: 1 where the car is the subject, less on lists. */
  sky?: number;
  /** A screen with a field in it passes `handled`, so a tap on a button works while the keyboard is up. */
  keyboardShouldPersistTaps?: ScrollViewProps['keyboardShouldPersistTaps'];
  /** Pulling down loads the data again. */
  onRefresh?: () => void;
  /** Whether the data is loading. The spinner shows only for a pull: a refresh on its own never moves the screen. */
  refreshing?: boolean;
  ref?: Ref<ScrollViewInstance>;
  testID?: string;
}) {
  const { theme, rt } = useUnistyles();
  styles.useVariants({ headed });
  const [pulled, setPulled] = useState(false);
  const [was, setWas] = useState(refreshing);
  if (was !== refreshing) {
    setWas(refreshing);
    if (!refreshing) setPulled(false);
  }
  const pull = () => {
    setPulled(true);
    onRefresh?.();
  };
  return (
    <View style={styles.screen}>
      <Sky paint={paint} strength={sky} />
      <ScrollView
        ref={ref}
        testID={testID}
        contentInsetAdjustmentBehavior={headed ? 'automatic' : 'never'}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        // The same screens let a drag put the keyboard away.
        keyboardDismissMode={keyboardShouldPersistTaps ? KEYBOARD_DISMISS : undefined}
        showsVerticalScrollIndicator={false}
        refreshControl={onRefresh ? <RefreshControl refreshing={pulled} onRefresh={pull} tintColor={theme.colors.muted} progressViewOffset={rt.insets.top} /> : undefined}
        contentContainerStyle={styles.content}
      >
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.bg,
  },
  content: {
    flexGrow: 1,
    paddingBottom: tabBarRoom(rt.insets.bottom),
    variants: {
      headed: { true: {}, false: { paddingTop: rt.insets.top + theme.space[1] } },
    },
  },
}));
