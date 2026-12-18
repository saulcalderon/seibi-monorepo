import { Stack } from 'expo-router';
import { useUnistyles } from 'react-native-unistyles';

/**
 * The car's form, a modal over the tabs (`(app)/_layout.tsx`) with a stack
 * of its own, so its lists push inside it: `new`, `[id]/edit` and `pick`
 * (make and model). Anything can open it with an id alone: `/vehicle/new`,
 * `/vehicle/<id>/edit`.
 */
export default function VehicleFormLayout() {
  const { theme } = useUnistyles();
  const ios = process.env.EXPO_OS === 'ios';
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.bg } }}>
      <Stack.Screen name="new" />
      <Stack.Screen name="[id]/edit" />
      <Stack.Screen
        name="pick"
        options={{
          headerShown: true,
          // Glass over the content on iOS 26, a plain bar on Android.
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
  );
}
