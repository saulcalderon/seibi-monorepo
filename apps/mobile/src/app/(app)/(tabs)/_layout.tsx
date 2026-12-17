import { Tabs } from 'expo-router/js-tabs';
import { useUnistyles } from 'react-native-unistyles';

import { useGarage, useGarageRefresh } from '@/data/garage/use-garage';
import { useRenderNudge } from '@/data/vehicle/render-nudge';
import { TabBar } from '@/shell/tab-bar';

/**
 * The app's four tabs: Inicio · Mi flota · Avisos · Asistente, under the
 * floating bar and its [+] (`src/shell/tab-bar.tsx`). Each tab is a stack of
 * its own, in `(home,fleet,reminders,estimates)/`. Tabs are static: adding
 * one is a code change, never a runtime toggle (it would remount the
 * navigator and lose every tab's place).
 */
export default function TabsLayout() {
  const { theme } = useUnistyles();
  // Cars without an image ask for one, whichever tab is open.
  useRenderNudge(useGarage().vehicles, useGarageRefresh());
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: theme.colors.bg } }}>
      <Tabs.Screen name="(home)" />
      <Tabs.Screen name="(fleet)" />
      <Tabs.Screen name="(reminders)" />
      <Tabs.Screen name="(estimates)" />
    </Tabs>
  );
}
