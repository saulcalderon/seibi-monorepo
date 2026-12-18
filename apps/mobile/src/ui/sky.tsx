import { View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { sky } from '@/theme/scene';

/**
 * The light at the top of a screen: cool from the left, warm from the right,
 * with a hint of the active car's paint. It sits behind everything and fades
 * into the screen's ground. `strength` is 1 where the car is the subject
 * (Inicio, the Vehicle), less on lists and forms.
 */
export function Sky({ paint, strength = 1 }: { paint?: string | null; strength?: number }) {
  const { theme } = useUnistyles();
  return <View pointerEvents="none" style={[styles.sky, { backgroundImage: sky(theme.scene, paint ?? 'white', strength) }]} />;
}

const styles = StyleSheet.create((theme) => ({
  sky: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: theme.size.sky,
  },
}));
