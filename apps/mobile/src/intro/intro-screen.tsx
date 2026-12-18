import { useEffect, useRef, useState, type ComponentRef, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
  type AccessibilityActionEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { motion } from '@/theme/tokens';
import { Button } from '@/ui/button';
import { Sky } from '@/ui/sky';
import { Text } from '@/ui/text';
import { Wordmark } from '@/ui/wordmark';

import { DueArt, PriceArt, RecordArt } from './art';
import { pageAt, slideControls } from './flow';

/** The three slides, each with its picture (src/intro/art.tsx). */
const SLIDES: readonly { key: 'record' | 'due' | 'price'; Art: ComponentType }[] = [
  { key: 'record', Art: RecordArt },
  { key: 'due', Art: DueArt },
  { key: 'price', Art: PriceArt },
];

/**
 * The Intro: what Seibi does, in three slides. `onFinish` runs on «Saltar»
 * and «Empezar»; the root layout's guards then open Login, nothing here
 * navigates.
 *
 * The slides are pages of a native paging scroll view, so a swipe follows
 * the finger; «Siguiente» moves through the same pages, without animation
 * under Reduce Motion. For VoiceOver and TalkBack only the current slide is
 * in the tree, the dots are one adjustable control (swipe up or down), and a
 * change of slide is announced, since the focus stays on the control that
 * made it.
 */
export function IntroScreen({ onFinish }: { onFinish: () => void }) {
  const { t } = useTranslation();
  const { theme } = useUnistyles();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [index, setIndex] = useState(0);
  const count = SLIDES.length;
  const controls = slideControls(index, count);

  // Say the new slide: the focus stays on «Siguiente» or the dots.
  const announced = useRef(index);
  useEffect(() => {
    if (announced.current === index) return;
    announced.current = index;
    AccessibilityInfo.announceForAccessibility(`${t('intro.pagerValue', { index: index + 1, count })}. ${t(`intro.slides.${SLIDES[index].key}.title`)}`);
  }, [index, count, t]);

  const go = (to: number) => {
    const next = Math.min(count - 1, Math.max(0, to));
    setIndex(next);
    scroller.current?.scrollTo({ x: next * width, animated: !reduced });
  };
  const onSettle = (event: NativeSyntheticEvent<NativeScrollEvent>) => setIndex(pageAt(event.nativeEvent.contentOffset.x, width, count));
  const onAdjust = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') go(index + 1);
    if (event.nativeEvent.actionName === 'decrement') go(index - 1);
  };

  return (
    <View testID="intro-screen" style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom + theme.space[3] }]}>
      <Sky strength={1} />
      <View style={styles.header}>
        <View accessible accessibilityRole="image" accessibilityLabel={t('brand.name')}>
          <Wordmark step="title2" />
        </View>
        {controls.skip ? (
          <Pressable testID="intro-skip" accessibilityRole="button" accessibilityLabel={t('intro.skip')} onPress={onFinish} hitSlop={theme.space[2]} style={styles.skip}>
            <Text weight={600}>{t('intro.skip')}</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView ref={scroller} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onSettle} style={styles.pages} testID="intro-pages">
        {SLIDES.map((slide, i) => (
          <Slide key={slide.key} slide={slide} width={width} current={i === index} />
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <View
          testID="intro-dots"
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={t('intro.pager')}
          accessibilityValue={{ text: t('intro.pagerValue', { index: index + 1, count }) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={onAdjust}
          style={styles.dots}
        >
          {SLIDES.map((slide, i) => (
            <Dot key={slide.key} on={i === index} />
          ))}
        </View>
        <Button testID="intro-next" block size="lg" label={controls.next === 'finish' ? t('intro.start') : t('intro.next')} onPress={() => (controls.next === 'finish' ? onFinish() : go(controls.next))} />
      </View>
    </View>
  );
}

/** One slide: its picture, then the title and the body. It scrolls on its own when the text is too large for the screen. */
function Slide({ slide, width, current }: { slide: (typeof SLIDES)[number]; width: number; current: boolean }) {
  const { t } = useTranslation();
  const { key, Art } = slide;
  return (
    <ScrollView
      style={{ width }}
      contentContainerStyle={styles.slide}
      showsVerticalScrollIndicator={false}
      importantForAccessibility={current ? 'auto' : 'no-hide-descendants'}
      accessibilityElementsHidden={!current}
      testID={`intro-slide-${key}`}
    >
      <View style={styles.art} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Art />
      </View>
      <View style={styles.copy}>
        <Text heading step="display" family="display" testID={current ? 'intro-title' : undefined}>
          {t(`intro.slides.${key}.title`)}
        </Text>
        <Text step="headline" tone="muted" testID={current ? 'intro-body' : undefined}>
          {t(`intro.slides.${key}.body`)}
        </Text>
      </View>
    </ScrollView>
  );
}

/** A dot: the current one is wider and `ink`; both change in 200 ms (none under Reduce Motion). */
function Dot({ on }: { on: boolean }) {
  const reduced = useReducedMotion();
  styles.useVariants({ on });
  return <Animated.View style={[styles.dot, !reduced && dotTransition]} />;
}

// Timing, not colours or sizes: a plain Reanimated CSS transition.
const dotTransition = {
  transitionProperty: ['width', 'backgroundColor'] as ['width', 'backgroundColor'],
  transitionDuration: 200,
  transitionTimingFunction: cubicBezier(...motion.curve.paint),
};

const styles = StyleSheet.create((theme) => ({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    // As tall as «Saltar», so the slides don't move when it goes on the last one.
    minHeight: theme.size.target + theme.space[2],
    paddingHorizontal: theme.space[6],
    paddingVertical: theme.space[1],
  },
  skip: {
    minHeight: theme.size.target,
    justifyContent: 'center',
  },
  pages: {
    flex: 1,
  },
  slide: {
    flexGrow: 1,
  },
  art: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: theme.space[2],
  },
  copy: {
    gap: theme.space[2],
    paddingHorizontal: theme.space[6],
    paddingBottom: theme.space[3],
  },
  footer: {
    gap: theme.space[1],
    paddingHorizontal: theme.space[5],
  },
  // As tall as a touch target, so the adjustable control is easy to find by touch.
  dots: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    alignItems: 'center',
    gap: theme.space[1.5],
    minHeight: theme.size.target,
    paddingHorizontal: theme.space[1],
  },
  dot: {
    height: theme.size.pagerDot.side,
    borderRadius: theme.radius.pill,
    variants: {
      on: {
        true: { width: theme.size.pagerDot.active, backgroundColor: theme.colors.ink },
        false: { width: theme.size.pagerDot.side, backgroundColor: theme.scene.dot },
      },
    },
  },
}));
