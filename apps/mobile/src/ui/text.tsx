import { createContext, useContext, useEffect, useId, useRef, type ReactNode } from 'react';
import { Platform, Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import type { TypeStep } from '@/theme/tokens';

import { textFits, type DrawnLine, type TextFitStore } from './text-fit';

/** Text colours. Each maps to the role that passes AA as text (`accent` → `accentText`). */
export type TextTone =
  | 'ink'
  | 'muted'
  | 'subtle'
  | 'accent'
  | 'ok'
  | 'soon'
  | 'overdue'
  | 'unknown'
  | 'onInverse'
  | 'onInverseMuted'
  | 'onAccent'
  /** The screen's background colour, as text on an `ink` fill: the primary button's label. */
  | 'bg';

export interface TextProps extends RNTextProps {
  /** A step of the type scale (docs/DESIGN.md → Type). */
  step?: TypeStep;
  /**
   * `display` for headings, `sans` for everything else.
   * `system` is the platform's own font at medium weight (SF Pro, Roboto),
   * only where a third party's brand rules ask for it (Google's sign-in button).
   */
  family?: 'display' | 'sans' | 'system';
  /** Tabular figures, so numbers line up and don't jump while they change. */
  numeric?: boolean;
  /** IBM Plex Sans' weight. Ignored by `display` (600) and `system` (500). */
  weight?: 400 | 500 | 600;
  tone?: TextTone;
  align?: 'left' | 'center' | 'right';
  /** Marks the text as a heading for VoiceOver and TalkBack. */
  heading?: boolean;
}

/** A screen that checks whether its text fits (the UI kit's sample screen) provides a store; elsewhere it is `null`. */
export const TextFitContext = createContext<TextFitStore | null>(null);

/** True inside a Text: a nested Text is a span of its parent's line, not a box of its own. */
const InText = createContext(false);

/**
 * Android only: a hair of trailing space, so a line is never cut (docs/DESIGN.md → Text that fits).
 * React Native 0.88 measures text with a `lineHeight` at its exact width and then lays it out to draw
 * about 1 px narrower (the width goes from pixels to points and back). The last word no longer fits,
 * moves to a second line, and that line falls outside the box: «Al día» draws «Al». A trailing space
 * hangs past the end of the line, so it widens the measured box without needing room of its own.
 */
const HANG = Platform.OS === 'android';

/**
 * The one text component. A screen picks a step, a family and a tone, never
 * a size or a colour. Text grows with the phone's text size (no cap, no fixed
 * height); numbers use tabular figures so columns line up.
 */
export function Text({
  step = 'body',
  family = 'sans',
  numeric = false,
  weight = 400,
  tone = 'ink',
  align,
  heading,
  style,
  children,
  accessibilityLabel,
  onLayout,
  onTextLayout,
  ...rest
}: TextProps) {
  styles.useVariants({ step, family, weight: family === 'sans' ? weight : undefined, numeric, tone, align });
  const nested = useContext(InText);
  const store = useContext(TextFitContext);
  const fit = useFitCheck(nested ? null : store, !rest.adjustsFontSizeToFit);
  const words = plainText(children);
  const hang = HANG && !nested && words !== '';

  const text = (
    <RNText
      accessibilityRole={heading ? 'header' : undefined}
      // The hanging space is drawing, not words: TalkBack and Maestro read the words alone.
      accessibilityLabel={accessibilityLabel ?? (hang ? words : undefined)}
      {...rest}
      onLayout={fit ? fit.onLayout(onLayout) : onLayout}
      onTextLayout={fit ? fit.onTextLayout(onTextLayout) : onTextLayout}
      style={[styles.text, style]}
    >
      {children}
      {hang ? <RNText style={styles.hang}> </RNText> : null}
    </RNText>
  );
  return nested ? text : <InText.Provider value>{text}</InText.Provider>;
}

/** The words of children that are only strings and numbers; `undefined` for anything richer. */
function plainText(children: ReactNode): string | undefined {
  if (children == null || typeof children === 'boolean') return '';
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children)) {
    const parts = children.map(plainText);
    return parts.every((part) => part !== undefined) ? parts.join('') : undefined;
  }
  return undefined;
}

type LayoutHandler = TextProps['onLayout'];
type TextLayoutHandler = TextProps['onTextLayout'];

/** With a store, reports after each layout whether the drawn lines fit the box (and its width, unless the text shrinks to fit). */
function useFitCheck(store: TextFitStore | null, widths: boolean) {
  const id = useId();
  const box = useRef<{ width: number; height: number } | null>(null);
  const lines = useRef<readonly DrawnLine[] | null>(null);
  useEffect(() => (store ? () => store.report(id, '', null) : undefined), [store, id]);
  if (!store) return null;
  const check = () => {
    if (!box.current || !lines.current) return;
    const words = lines.current.map((line) => line.text).join('').trim();
    store.report(id, words, textFits(box.current, lines.current, { widths }));
  };
  return {
    onLayout: (handler: LayoutHandler): LayoutHandler => (event) => {
      box.current = event.nativeEvent.layout;
      check();
      handler?.(event);
    },
    onTextLayout: (handler: TextLayoutHandler): TextLayoutHandler => (event) => {
      lines.current = event.nativeEvent.lines;
      check();
      handler?.(event);
    },
  };
}

const styles = StyleSheet.create((theme) => ({
  text: {
    variants: {
      step: theme.type,
      family: {
        display: { fontFamily: theme.fonts.display },
        sans: {},
        system: { fontWeight: '500' },
      },
      weight: {
        400: { fontFamily: theme.fonts.sans[400] },
        500: { fontFamily: theme.fonts.sans[500] },
        600: { fontFamily: theme.fonts.sans[600] },
      },
      numeric: { true: { fontVariant: ['tabular-nums'] }, false: {} },
      tone: {
        ink: { color: theme.colors.ink },
        muted: { color: theme.colors.muted },
        subtle: { color: theme.colors.subtle },
        accent: { color: theme.colors.accentText },
        ok: { color: theme.colors.okText },
        soon: { color: theme.colors.soonText },
        overdue: { color: theme.colors.overdueText },
        unknown: { color: theme.colors.unknownText },
        onInverse: { color: theme.colors.onInverse },
        onInverseMuted: { color: theme.colors.onInverseMuted },
        onAccent: { color: theme.colors.onAccent },
        bg: { color: theme.colors.bg },
      },
      align: {
        left: { textAlign: 'left' },
        center: { textAlign: 'center' },
        right: { textAlign: 'right' },
      },
    },
  },
  // The regular weight whatever the family, and no tracking of its own:
  // a display heading's negative tracking would eat the space.
  hang: {
    fontFamily: theme.fonts.sans[400],
    fontSize: theme.size.hangingSpace,
    letterSpacing: 0,
  },
}));
