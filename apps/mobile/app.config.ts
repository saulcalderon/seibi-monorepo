import type { ConfigContext, ExpoConfig } from 'expo/config';
import { type ConfigPlugin, withAppDelegate } from 'expo/config-plugins';
import { withSentry } from '@sentry/react-native/expo';

// Text iOS draws for the app (permission prompts), outside i18next. One file
// per language, listed in `locales` below.
import nativeEs from './locales/es.json';

/**
 * The languages Seibi ships (src/i18n/languages.ts lists the same ones). The
 * OS draws its own text inside the app (permission prompts, system pickers)
 * in one of these, and offers only these in the per-app language setting.
 */
const LANGUAGES = ['es'];

/**
 * The EAS project that both variants share: one slug, one project id
 * (per-variant slugs break EAS): @saulcalderon1408/seibi on expo.dev.
 */
const EAS_PROJECT_ID = '8cd6e34e-ced3-4e00-9375-acf17d7c3c6e';

/**
 * Two installs that live side by side on one phone, picked by
 * EXPO_PUBLIC_APP_VARIANT. Each has its own URL scheme so deep links reach
 * the right one. The `preview` EAS profile builds `production`.
 */
const VARIANTS = {
  development: { name: 'Seibi Dev', id: 'com.seibiapp.app.dev', scheme: 'seibi-dev' },
  production: { name: 'Seibi', id: 'com.seibiapp.app', scheme: 'seibi' },
} as const;

type AppVariant = keyof typeof VARIANTS;

function appVariant(): AppVariant {
  // Unset means production, so an `eas update` run without the variable
  // can never ship development behaviour to store builds.
  const value = process.env.EXPO_PUBLIC_APP_VARIANT ?? 'production';
  if (value === 'development' || value === 'production') return value;
  throw new Error(`EXPO_PUBLIC_APP_VARIANT must be "development" or "production"; got "${value}".`);
}

/**
 * Google Sign-In on iOS opens through a URL scheme made from the iOS OAuth
 * client id (`<id>.apps.googleusercontent.com` reversed). Each variant has
 * its own client, so the id comes from the build's environment. Without it
 * the plugin is left out and the app hides the Google button.
 */
function googleSignInPlugin(): [string, { iosUrlScheme: string }][] {
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  if (!iosClientId) return [];
  const suffix = '.apps.googleusercontent.com';
  if (!iosClientId.endsWith(suffix)) {
    throw new Error(`EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID must end with "${suffix}"; got "${iosClientId}".`);
  }
  const iosUrlScheme = `com.googleusercontent.apps.${iosClientId.slice(0, -suffix.length)}`;
  return [['@react-native-google-signin/google-signin', { iosUrlScheme }]];
}

/**
 * iOS keeps HTTP answers in a disk cache (Library/Caches/<bundle id>/Cache.db)
 * in plain text, Supabase's included: the sign-in and refresh answers with
 * their access and refresh tokens, and the account. That would undo the
 * sealed session (src/auth/device.ts) and outlive sign-out, and a request's
 * `Cache-Control: no-store` does not stop it. So the app starts with an
 * in-memory cache only, after clearing whatever an earlier build stored.
 * Android's HTTP client honours the request header (src/lib/supabase.ts).
 */
const withoutHttpDiskCache: ConfigPlugin = (config) =>
  withAppDelegate(config, (mod) => {
    const marker = '// Seibi: no HTTP disk cache';
    if (mod.modResults.contents.includes(marker)) return mod;
    const launch = /(didFinishLaunchingWithOptions[^{]*\{\n)/;
    if (mod.modResults.language !== 'swift' || !launch.test(mod.modResults.contents)) {
      throw new Error('withoutHttpDiskCache: AppDelegate.swift has no didFinishLaunchingWithOptions to extend.');
    }
    mod.modResults.contents = mod.modResults.contents.replace(
      launch,
      `$1    ${marker} (app.config.ts, withoutHttpDiskCache).\n` +
        '    URLCache.shared.removeAllCachedResponses()\n' +
        '    URLCache.shared = URLCache(memoryCapacity: 4 * 1024 * 1024, diskCapacity: 0, directory: nil)\n',
    );
    return mod;
  });

/**
 * Sentry's native setup (SEI-45): its Xcode and Gradle steps upload the
 * release build's source maps and debug symbols. The organization and
 * project come from the build's environment (SENTRY_ORG, SENTRY_PROJECT),
 * the token only from SENTRY_AUTH_TOKEN (an EAS secret), never from here.
 * Without the token the upload is turned off, so a build with no Sentry
 * setup still succeeds; the SDK in the app is the same either way.
 *
 * Applied here rather than listed in `plugins`, so none of this reaches the
 * fingerprint: the token exists on the EAS builder but not where `eas update`
 * runs, and a listed plugin's options would give the two different runtime
 * versions, so updates would never reach the build.
 */
const withSentryBuild: ConfigPlugin = (config) =>
  withSentry(config, {
    // Unset, sentry.properties leaves them out and sentry-cli reads the
    // same variables at upload time.
    organization: process.env.SENTRY_ORG,
    project: process.env.SENTRY_PROJECT,
    url: 'https://sentry.io/',
    disableAutoUpload: !process.env.SENTRY_AUTH_TOKEN,
  });

export default ({ config }: ConfigContext): ExpoConfig => {
  const variantName = appVariant();
  const variant = VARIANTS[variantName];

  return withSentryBuild(withoutHttpDiskCache({
    ...config,
    name: variant.name,
    slug: 'seibi',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/images/icon.png',
    scheme: variant.scheme,
    userInterfaceStyle: 'automatic',
    runtimeVersion: { policy: 'fingerprint' },
    ios: {
      bundleIdentifier: variant.id,
      supportsTablet: false,
      config: { usesNonExemptEncryption: false },
      // Spanish is the source language, also for the native strings.
      infoPlist: { CFBundleDevelopmentRegion: 'es' },
    },
    android: {
      package: variant.id,
      adaptiveIcon: {
        backgroundColor: '#F2F4F7',
        foregroundImage: './assets/images/android-icon-foreground.png',
        monochromeImage: './assets/images/android-icon-monochrome.png',
      },
      predictiveBackGestureEnabled: false,
      // Only React Native's old debug overlay used it; Play asks every app that declares it why.
      blockedPermissions: ['android.permission.SYSTEM_ALERT_WINDOW'],
      // FCM, for push on Android: the Firebase project's config with both
      // packages, from the EAS file variable GOOGLE_SERVICES_JSON. Without it
      // the build has no FCM and Android gets no push token.
      ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
    },
    locales: { es: './locales/es.json' },
    plugins: [
      // Colours come from the Unistyles theme, which updates natively; Expo
      // Router's own re-render of every screen on a colour-scheme change
      // (for its `Color` API) is not needed (SEI-42).
      ['expo-router', { adaptiveColors: false }],
      ['expo-localization', { supportedLocales: LANGUAGES }],
      // The dev client opens through `exp+seibi://`. Only Seibi Dev claims it,
      // so `expo start` never opens the store app by mistake.
      ['expo-dev-client', { addGeneratedScheme: variantName === 'development' }],
      [
        'expo-splash-screen',
        {
          // The isotype on the theme's screen background, light or night as
          // the phone is: most launches open a signed-in app that follows the
          // phone, so a light splash would flash before a night Inicio.
          // Changing any of this is native: it needs a new build.
          backgroundColor: '#F2F4F7', // palettes.ts → light.bg
          image: './assets/images/splash-icon.png',
          imageWidth: 160,
          dark: {
            backgroundColor: '#0E0F11', // palettes.ts → night.bg
            // The same mark with white ticks (logoTickOnDark).
            image: './assets/images/splash-icon-dark.png',
          },
        },
      ],
      [
        'expo-image-picker',
        {
          // Invoice photo on a Service (S12, SEI-67) ships by OTA, so the module is in the first binary.
          photosPermission: nativeEs.ios.NSPhotoLibraryUsageDescription,
          cameraPermission: nativeEs.ios.NSCameraUsageDescription,
          microphonePermission: false,
        },
      ],
      // Sign in with Apple entitlement. Supabase's Apple provider must list
      // both bundle ids (com.seibiapp.app, com.seibiapp.app.dev) as client ids.
      'expo-apple-authentication',
      // The session's encryption key (Keychain / Android Keystore). No Face
      // ID prompt guards it, so no Face ID usage string is declared.
      ['expo-secure-store', { faceIDPermission: false }],
      // The kv-store: the sealed session and local preferences.
      'expo-sqlite',
      [
        // Reminders as push through Expo (SEI-47). The prompt shows only from
        // Avisos' card or Perfil's switch (src/push/), never at launch.
        // Seibi Dev registers with APNs' sandbox, the store app with production.
        // Changing any of this is native: it needs a new build.
        'expo-notifications',
        {
          icon: './assets/images/android-icon-monochrome.png',
          color: '#e85322', // palettes.ts → light.radiant
          defaultChannel: 'reminders', // src/push/device.ts → REMINDERS_CHANNEL
          mode: variantName === 'development' ? 'development' : 'production',
        },
      ],
      ...googleSignInPlugin(),
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
    ...(EAS_PROJECT_ID
      ? {
          extra: { ...config.extra, eas: { projectId: EAS_PROJECT_ID } },
          updates: { url: `https://u.expo.dev/${EAS_PROJECT_ID}` },
        }
      : {
          updates: { enabled: false },
        }),
  }));
};
