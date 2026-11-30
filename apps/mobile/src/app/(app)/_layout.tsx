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
  const sheet = {
    presentation: 'formSheet',
    sheetGrabberVisible: true,
    sheetCornerRadius: theme.radius['3xl'],
    contentStyle: { backgroundColor: theme.colors.bg },
  } as const;
  return (
    <Stack screenOptions={{ headerShown: false }} screenLayout={sheetScreenLayout}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="actions" options={{ ...sheet, sheetAllowedDetents: 'fitToContents' }} />
      {/* The Service form (S7): tall, as the PWA's sheet; record-service?vehicleId= | serviceId= | tasks=. */}
      <Stack.Screen name="record-service" options={{ ...sheet, sheetAllowedDetents: [0.92] }} />
      <Stack.Screen name="update-mileage" options={{ ...sheet, sheetAllowedDetents: 'fitToContents' }} />
      {/* «Corregir lectura» (S6): a reading row in the Vehicle's Historial. */}
      <Stack.Screen name="correct-reading" options={{ ...sheet, sheetAllowedDetents: 'fitToContents' }} />
      {/* The Routine sheet (S6): a row in Uso's «Rutinas semanales» or its «Agregar rutina». */}
      <Stack.Screen name="routine" options={{ ...sheet, sheetAllowedDetents: 'fitToContents' }} />
      {/* Perfil's sheets (S11): name, level and location. */}
      <Stack.Screen name="profile-name" options={{ ...sheet, sheetAllowedDetents: 'fitToContents' }} />
      <Stack.Screen name="profile-level" options={{ ...sheet, sheetAllowedDetents: 'fitToContents' }} />
      <Stack.Screen name="profile-location" options={{ ...sheet, sheetAllowedDetents: 'fitToContents' }} />
      {/* Avisos' sheets (S9): a Reminder's detail, «¿Cuándo fue…?» and «Nuevo Recordatorio». */}
      <Stack.Screen name="reminder" options={{ ...sheet, sheetAllowedDetents: 'fitToContents' }} />
      <Stack.Screen name="last-done" options={{ ...sheet, sheetAllowedDetents: 'fitToContents' }} />
      <Stack.Screen name="new-reminder" options={{ ...sheet, sheetAllowedDetents: 'fitToContents' }} />
      {/* «Agendar Cita» (S13): the [+], the Vehicle detail and a Reminder's «Agendar». Tall, as the PWA's
          sheet: its 14 task chips make it longer than a phone's screen, where a fitted sheet hid «Guardar Cita». */}
      <Stack.Screen name="schedule-appointment" options={{ ...sheet, sheetAllowedDetents: [0.92] }} />
      {/* A Service's invoice photo (S12): «Factura» on a Service's card in the Vehicle's Historial. */}
      <Stack.Screen name="invoice" options={{ presentation: 'modal', contentStyle: { backgroundColor: theme.colors.bg } }} />
      {/* The Vehicle form (S5): a modal with its own stack, so its pickers push inside it. */}
      <Stack.Screen name="vehicle" options={{ presentation: 'modal', contentStyle: { backgroundColor: theme.colors.bg } }} />
      {/* The data check and Inicio's sample screen exist in Seibi Dev (the development variant) only. */}
      <Stack.Protected guard={process.env.EXPO_PUBLIC_APP_VARIANT === 'development'}>
        <Stack.Screen
          name="data-check"
          options={{ headerShown: true, title: t('dataCheck.title'), headerBackButtonDisplayMode: 'minimal' }}
        />
        <Stack.Screen
          name="garage-fixture"
          options={{ headerShown: true, title: t('home.fixture.title'), headerBackButtonDisplayMode: 'minimal' }}
        />
      </Stack.Protected>
    </Stack>
  );
}
