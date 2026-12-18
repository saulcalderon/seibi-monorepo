import { Stack } from 'expo-router';
import { useUnistyles } from 'react-native-unistyles';

export type TabRoot = 'index' | 'fleet' | 'reminders' | 'estimates';

/**
 * The stack inside each tab (after Paradero's `src/components/tab-stack.tsx`,
 * MIT): the tab's first screen draws its own title; the screens opened from
 * it have the system's back button, with the tab's name beside it. A Vehicle
 * or Perfil opens inside the tab you are in, so the bar and the [+] stay on
 * screen however deep you go, and each tab keeps its place while you visit
 * another.
 */
export function TabStack({ root, title }: { root: TabRoot; title: string }) {
  const { theme } = useUnistyles();
  const ios = process.env.EXPO_OS === 'ios';
  return (
    <Stack
      screenOptions={{
        // iOS draws the header over the content and the sky; Android's is a plain bar on the screen's ground.
        headerTransparent: ios,
        headerShadowVisible: false,
        headerStyle: ios ? undefined : { backgroundColor: theme.colors.bg },
        headerTintColor: theme.colors.ink,
        headerTitleStyle: { fontFamily: theme.fonts.display, color: theme.colors.ink },
        headerBackTitleStyle: { fontFamily: theme.fonts.sans[600], fontSize: theme.type.body.fontSize },
        headerBackButtonMenuEnabled: false,
        contentStyle: { backgroundColor: theme.colors.bg },
      }}
    >
      <Stack.Screen name={root} options={{ title, headerShown: false }} />
      <Stack.Screen name="vehicle/[id]" options={{ title: '', headerBackTitle: title }} />
      <Stack.Screen name="profile" options={{ title: '', headerBackTitle: title }} />
    </Stack>
  );
}
