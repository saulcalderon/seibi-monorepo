import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  FadeInRight,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { contact, halo } from '@/theme/scene';
import { motion } from '@/theme/tokens';

import { CAR_ASPECT, CarImage, type CarLook } from './car-image';
import { Platform, type SegmentStatus } from './platform';
import { frontSegment, PLATFORM, settleTurn } from './platform-logic';

/** The car's share of the stage's width, and where its tyres sit on the platform's 104 pt drawing. */
const CAR_SHARE = 0.86;
const TYRE_LINE = 66;
/** Degrees the platform turns for each point the finger moves. */
const TURN_PER_POINT = 0.55;

export interface CarStageProps {
  /** Null draws an empty platform. */
  vehicle: CarLook | null;
  segments: readonly SegmentStatus[];
  /** The stage's width; the car and the platform follow it. */
  width: number;
  /** The car's share of the width, when it isn't the usual one. */
  share?: number;
  /** A horizontal drag turns the platform; it settles with a segment in front and says which. */
  onFront?: (index: number) => void;
  /** Something over the stage (a button on an empty platform). */
  children?: ReactNode;
  testID?: string;
}

/**
 * The car standing on its platform, under a studio light. The car drives in
 * when it changes; a drag turns the platform, so each thing it has coming up
 * can be brought to the front. With Reduce Motion on nothing slides: the
 * platform jumps to where it settles.
 */
export function CarStage({ vehicle, segments, width, share = CAR_SHARE, onFront, children, testID }: CarStageProps) {
  const { theme } = useUnistyles();
  const reduced = useReducedMotion();
  const turn = useSharedValue(0);
  const start = useSharedValue(0);
  const lean = useSharedValue(0);
  const count = segments.length;

  useAnimatedReaction(
    () => frontSegment(count, turn.get()),
    (front, before) => {
      if (onFront && before !== null && front !== before) runOnJS(onFront)(front);
    },
    [count, onFront],
  );

  const pan = Gesture.Pan()
    .enabled(Boolean(onFront) && count > 1)
    // Sideways only: a vertical drag still scrolls the screen.
    .activeOffsetX([-8, 8])
    .failOffsetY([-12, 12])
    .onStart(() => {
      start.set(turn.get());
    })
    .onUpdate((event) => {
      if (reduced) return;
      turn.set(start.get() - event.translationX * TURN_PER_POINT);
      lean.set(Math.max(-10, Math.min(10, event.translationX * 0.07)));
    })
    .onEnd((event) => {
      const raw = start.get() - event.translationX * TURN_PER_POINT;
      const to = settleTurn(raw, -event.velocityX * TURN_PER_POINT, count);
      turn.set(reduced ? to : withTiming(to, { duration: motion.platform.settle, easing: Easing.out(Easing.quad) }));
      lean.set(reduced ? 0 : withSpring(0, motion.platform.lean));
    });

  // Another car, or another list: the most urgent one goes back to the front.
  useEffect(() => {
    turn.set(0);
  }, [turn, count, vehicle?.model]);

  const carStyle = useAnimatedStyle(() => ({ transform: [{ translateX: lean.get() }] }));

  const scale = width / PLATFORM.width;
  const carWidth = width * share;
  const carHeight = carWidth / CAR_ASPECT;
  // The cut-out's ground line is 4 % above the bottom of its frame.
  const ground = carHeight * 0.96;
  const platformTop = Math.max(0, ground - TYRE_LINE * scale);
  const height = platformTop + PLATFORM.height * scale;

  const stage = (
    <View style={[styles.stage, { width, height }]} testID={testID}>
      <View pointerEvents="none" style={[styles.layer, { left: width * 0.06, right: width * 0.06, top: -carHeight * 0.16, height: carHeight * 1.2, backgroundImage: halo(theme.scene) }]} />
      <View pointerEvents="none" style={[styles.layer, styles.across, { top: platformTop }]}>
        <Platform width={width} segments={segments} turn={turn} />
      </View>
      {vehicle ? (
        <Animated.View style={[styles.layer, { left: (width - carWidth) / 2, top: 0 }, carStyle]}>
          <Animated.View
            key={`${vehicle.brand}-${vehicle.model}-${vehicle.year}`}
            entering={reduced ? undefined : FadeInRight.duration(motion.car.enter).easing(Easing.bezier(...motion.curve.glide))}
          >
            <View pointerEvents="none" style={[styles.layer, { left: carWidth * 0.1, width: carWidth * 0.78, top: carHeight * 0.83, height: carHeight * 0.17, backgroundImage: contact(theme.scene) }]} />
            <CarImage vehicle={vehicle} width={carWidth} testID={testID ? `${testID}-car` : undefined} />
          </Animated.View>
        </Animated.View>
      ) : null}
      {children}
    </View>
  );
  return onFront ? <GestureDetector gesture={pan}>{stage}</GestureDetector> : stage;
}

const styles = StyleSheet.create(() => ({
  stage: {
    alignSelf: 'center',
  },
  layer: {
    position: 'absolute',
  },
  across: {
    left: 0,
    right: 0,
  },
}));
