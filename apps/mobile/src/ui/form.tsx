import { createContext, use, useState, type ReactNode, type RefObject } from 'react';
import { Platform, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { KeyboardAwareScrollView, KeyboardStickyView, useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { keyboardCover, sheetBottomOffset, sheetRoom, type SheetPlatform } from './sheet-keyboard';
import { Sky } from './sky';

const platform: SheetPlatform = Platform.OS === 'android' ? 'android' : 'ios';

/**
 * Scrolling a form puts the keyboard away: the number pad has no return
 * key, so this is how a person closes it. Use it on every scroll view that
 * holds fields.
 */
export const KEYBOARD_DISMISS = 'on-drag';

/** True inside a `formSheet` route of a stack that uses `sheetScreenLayout`. */
const InSheet = createContext(false);

/** Whether this is drawn on a white sheet, where a field takes the soft fill instead of white. */
export const useInSheet = () => use(InSheet);

/**
 * A stack's `screenLayout` that tells each `formSheet` route it is one, so
 * its `FormLayout` leaves to the sheet what the sheet does by itself: rise
 * above the keyboard. For a stack that fills the window, as `(app)`'s does:
 * the room above a sheet is measured against the window.
 */
export function sheetScreenLayout({ children, options }: { children: ReactNode; options: { presentation?: string } }) {
  return <InSheet value={options.presentation === 'formSheet'}>{children}</InSheet>;
}

/**
 * A form's scrolling body and its action bar. The bar (the save button)
 * rides on top of the keyboard, frame by frame on the UI thread
 * (react-native-keyboard-controller), so it never sits under it; the
 * focused field scrolls into view above the bar. Use it as the content of a
 * `formSheet` route or a full-screen form.
 *
 * A form sheet makes room for the keyboard by itself (react-native-screens on
 * Android, UIKit on iOS), so in one the bar and the scroll make up only what
 * the sheet couldn't (`sheet-keyboard.ts`, SEI-76).
 */
export function FormLayout({
  children,
  footer,
  testID,
  scrollRef,
  divider = true,
  header,
  sky,
  paint,
}: {
  children: ReactNode;
  footer: ReactNode;
  testID?: string;
  /** The line over the action bar. The first-run questions leave it out, as the PWA's do. */
  divider?: boolean;
  /** Stays at the top while the form scrolls (a modal's bar). */
  header?: ReactNode;
  /** The light behind a full-screen form, 0 to 1. A sheet has none. */
  sky?: number;
  /** The paint that tints that light. */
  paint?: string | null;
  /** The scroll view, to bring a field with an error into view. */
  scrollRef?: RefObject<ScrollViewInstance | null>;
}) {
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const inSheet = use(InSheet);
  const [footerHeight, setFooterHeight] = useState(0);
  const [sheetHeight, setSheetHeight] = useState(0);
  const room = inSheet ? sheetRoom({ windowHeight: window.height, topInset: insets.top, sheetHeight }) : 0;
  const clearance = footerHeight + theme.space[4];
  styles.useVariants({ divider, inSheet });
  const bar = (
    <View onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)} style={[styles.footer, { paddingBottom: insets.bottom + theme.space[3] }]}>
      {footer}
    </View>
  );
  return (
    <View
      style={styles.screen}
      testID={testID}
      onLayout={inSheet ? (event) => setSheetHeight(event.nativeEvent.layout.height) : undefined}
    >
      {inSheet ? null : <Sky strength={sky ?? 0.5} paint={paint} />}
      {header}
      <KeyboardAwareScrollView
        // Its ref is a ScrollView; the library's own ref type resolves against a second copy of React's types.
        ref={scrollRef as never}
        bottomOffset={inSheet ? sheetBottomOffset({ clearance, room, bottomInset: insets.bottom, platform }) : clearance}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={KEYBOARD_DISMISS}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      >
        {children}
      </KeyboardAwareScrollView>
      {inSheet ? (
        <SheetActionBar room={room} bottomInset={insets.bottom}>
          {bar}
        </SheetActionBar>
      ) : (
        // With the keyboard up, the home-indicator padding is behind it: drop it.
        <KeyboardStickyView offset={{ opened: insets.bottom }}>{bar}</KeyboardStickyView>
      )}
    </View>
  );
}

/** The action bar in a sheet: it rises only by what the keyboard still covers. */
function SheetActionBar({ room, bottomInset, children }: { room: number; bottomInset: number; children: ReactNode }) {
  const { height } = useReanimatedKeyboardAnimation();
  const rise = useAnimatedStyle(() => ({
    transform: [{ translateY: -keyboardCover({ keyboard: -height.value, room, bottomInset, platform }) }],
  }));
  return <Animated.View style={rise}>{children}</Animated.View>;
}

const styles = StyleSheet.create((theme) => ({
  screen: {
    flex: 1,
    variants: {
      // A sheet is white; a full screen has the sky.
      inSheet: { true: { backgroundColor: theme.colors.surface }, false: { backgroundColor: theme.colors.bg } },
    },
  },
  content: {
    gap: theme.space[4],
    paddingHorizontal: theme.space[5],
    paddingTop: theme.space[2],
    paddingBottom: theme.space[6],
  },
  footer: {
    gap: theme.space[2],
    paddingHorizontal: theme.space[5],
    paddingTop: theme.space[3],
    variants: {
      inSheet: { true: { backgroundColor: theme.colors.surface }, false: { backgroundColor: theme.colors.bg } },
      divider: {
        true: { borderTopWidth: theme.size.border.thin, borderTopColor: theme.colors.line },
        false: {},
      },
    },
  },
}));
