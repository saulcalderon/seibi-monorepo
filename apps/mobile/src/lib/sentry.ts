import * as Sentry from '@sentry/react-native';
import * as Updates from 'expo-updates';

import { sentryEnvironment } from './sentry-config';

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

/** Where this build reports errors, or null (the rules: src/lib/sentry-config.ts). */
export const SENTRY_ENVIRONMENT = sentryEnvironment({
  dsn,
  variant: process.env.EXPO_PUBLIC_APP_VARIANT,
  // Empty if expo-updates failed to start (its fallback controller), so
  // that rare launch reports nothing.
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

/**
 * Preview builds that report get Perfil's «Pruebas» (never Seibi Dev or the
 * store app): test errors that prove an error reaches Sentry with a readable
 * stack trace.
 */
export const SENTRY_TESTS_AVAILABLE = SENTRY_ENVIRONMENT === 'preview';

/** A handled error, sent with captureException. */
export function sendSentryTestError() {
  if (!SENTRY_TESTS_AVAILABLE) return;
  Sentry.captureException(new Error('Seibi Sentry test error (SEI-45)'));
}

/**
 * An uncaught error, the way a real crash arrives: Sentry's global handler
 * reports it, then React Native's own handler closes the app.
 */
export function throwSentryTestCrash() {
  if (!SENTRY_TESTS_AVAILABLE) return;
  throw new Error('Seibi Sentry test crash (SEI-45)');
}

/**
 * Wraps the root component for Sentry's touch breadcrumbs. Uncaught errors,
 * render errors included, reach Sentry through its global handler.
 * Re-exported so only this module imports the SDK.
 */
export const wrapWithSentry = Sentry.wrap;
