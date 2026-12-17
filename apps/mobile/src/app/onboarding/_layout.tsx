import { Stack } from 'expo-router';
import { useUnistyles } from 'react-native-unistyles';

import { FirstRunProvider } from '@/onboarding/state';

/**
 * The first-run questions (Onboarding): one screen per step in a native
 * stack, so the system's back (the edge swipe, Android's back) returns to
 * the step before. The root layout opens this group while the profile has no
 * `onboarded_at` and leaves it once the last step saves one.
 */
export default function FirstRunLayout() {
  const { theme } = useUnistyles();
  const ios = process.env.EXPO_OS === 'ios';
  return (
    <FirstRunProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.bg } }}>
        <Stack.Screen name="index" />
        {/* The make's and the model's list, as in the car form. */}
        <Stack.Screen
          name="pick"
          options={{
            headerShown: true,
            headerTransparent: ios,
            headerShadowVisible: false,
            headerStyle: ios ? undefined : { backgroundColor: theme.colors.bg },
            headerTintColor: theme.colors.ink,
            headerTitleStyle: { fontFamily: theme.fonts.display, color: theme.colors.ink },
            headerBackButtonDisplayMode: 'minimal',
            headerBackButtonMenuEnabled: false,
          }}
        />
      </Stack>
    </FirstRunProvider>
  );
}
