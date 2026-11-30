import * as Sentry from '@sentry/react-native';
import * as Updates from 'expo-updates';

import { sentryEnvironment } from './sentry-config';

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

/**
 * Where this build reports errors (src/lib/sentry-config.ts): `preview` or
 * `production`, or null when it reports nothing (Seibi Dev, Metro, no DSN).
 */
export const SENTRY_ENVIRONMENT = sentryEnvironment({
  dsn,
  variant: process.env.EXPO_PUBLIC_APP_VARIANT,
  channel: Updates.channel,
  dev: __DEV__,
});

/**
 * Starts Sentry for errors and native crashes, once, before the first
 * render (src/app/_layout.tsx). No tracing and no replay. Release and dist
 * are the SDK's own (bundle id, version and build number); stack traces
 * find their source map by debug ID (metro.config.js), and the SDK adds the
 * EAS Update id and channel to each event, so an update needs no release of
 * its own.
 */
export function initSentry() {
  if (!SENTRY_ENVIRONMENT) return;
  Sentry.init({
    dsn,
    environment: SENTRY_ENVIRONMENT,
    // No IP address, cookies or request bodies; the user is only an id.
    sendDefaultPii: false,
  });
}

/** Tags events with the signed-in account's id (no email, no name), or clears it. */
export function setSentryUser(id: string | null) {
  if (!SENTRY_ENVIRONMENT) return;
  Sentry.setUser(id ? { id } : null);
}

/** Preview builds only (Perfil): proves an error reaches Sentry with a readable stack. */
export function sendSentryTestError() {
  Sentry.captureException(new Error('Seibi Sentry test error (SEI-45)'));
}

/** Wraps the root component so render errors and touch breadcrumbs reach Sentry. */
export const wrapWithSentry = Sentry.wrap;
