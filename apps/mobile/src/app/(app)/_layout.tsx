import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useUnistyles } from 'react-native-unistyles';

import { useNotificationTaps, usePushSync } from '@/push/hooks';
import { sheetScreenLayout } from '@/ui/form';

/** A link straight to a sheet still opens it over the tabs, so closing it leaves you in the app. */
export const unstable_settings = { anchor: '(tabs)' };

// Everything that needs a session. The root layout opens this group only
// while signed in (Stack.Protected). The tabs are its first screen; the
// actions sheet and the forms it opens are presented over them as native
// form sheets. `sheetScreenLayout` tells a form in a sheet that it is one,
// so it leaves to the sheet the keyboard room the sheet makes by itself
// (ARCHITECTURE.md → Sheets and the keyboard).
export default function AppLayout() {
  const { t } = useTranslation();
  // Push (SEI-47): this phone's token stays registered while signed in, and
  // a tapped notification opens its Vehicle, also one that launched the app.
  usePushSync();
  useNotificationTaps();
  const { theme } = useUnistyles();
  const ios = process.env.EXPO_OS === 'ios';
  const sheet = {
    presentation: 'formSheet',
    sheetGrabberVisible: true,
    sheetCornerRadius: theme.radius.sheet,
    contentStyle: { backgroundColor: theme.colors.surface },
  } as const;
  /** As tall as what it holds. */
  const fitted = { ...sheet, sheetAllowedDetents: 'fitToContents' } as const;
  /** Nearly the whole screen, for a list or a form longer than it. */
  const tall = { ...sheet, sheetAllowedDetents: [0.92] };
  /** Two thirds, with room to grow for a calendar or a long list. */
  const medium = { ...sheet, sheetAllowedDetents: [0.66, 0.92] };
  const modal = { presentation: 'modal', contentStyle: { backgroundColor: theme.colors.bg } } as const;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.bg } }} screenLayout={sheetScreenLayout}>
      <Stack.Screen name="(tabs)" />
      {/* [+] and what it opens. */}
      <Stack.Screen name="actions" options={fitted} />
      <Stack.Screen name="record-service" options={modal} />
      <Stack.Screen name="update-mileage" options={fitted} />
      <Stack.Screen name="schedule-appointment" options={medium} />
      <Stack.Screen name="new-reminder" options={medium} />
      <Stack.Screen name="vehicle" options={modal} />
      {/* Inicio and the car's page. */}
      <Stack.Screen name="switch-vehicle" options={fitted} />
      <Stack.Screen name="service" options={fitted} />
      <Stack.Screen name="invoice" options={modal} />
      <Stack.Screen name="correct-reading" options={fitted} />
      <Stack.Screen name="weekly-usage" options={fitted} />
      {/* A Reminder's page, pushed over the tabs, and its sheets. */}
      <Stack.Screen
        name="reminder"
        options={{
          headerShown: true,
          title: '',
          headerTransparent: ios,
          headerShadowVisible: false,
          headerStyle: ios ? undefined : { backgroundColor: theme.colors.bg },
          headerTintColor: theme.colors.ink,
          headerBackButtonDisplayMode: 'minimal',
        }}
      />
      <Stack.Screen name="last-done" options={fitted} />
      <Stack.Screen name="snooze" options={fitted} />
      <Stack.Screen name="complete-record" options={tall} />
      {/* Perfil. */}
      <Stack.Screen name="profile-name" options={fitted} />
      <Stack.Screen name="profile-level" options={fitted} />
      <Stack.Screen name="profile-location" options={fitted} />
      <Stack.Screen name="profile-notice" options={fitted} />
      <Stack.Screen name="one" options={modal} />
      {/* The data check exists in Seibi Dev (the development variant) only. */}
      <Stack.Protected guard={process.env.EXPO_PUBLIC_APP_VARIANT === 'development'}>
        <Stack.Screen name="data-check" options={{ headerShown: true, title: t('dataCheck.title'), headerBackButtonDisplayMode: 'minimal' }} />
      </Stack.Protected>
    </Stack>
  );
}
