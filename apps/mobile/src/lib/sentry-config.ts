/** The Sentry environments Seibi reports to, one per EAS build profile that reports. */
export type SentryEnvironment = 'preview' | 'production';

export interface SentryBuild {
  /** EXPO_PUBLIC_SENTRY_DSN, from the EAS environment of the build or update. */
  dsn: string | undefined;
  /** EXPO_PUBLIC_APP_VARIANT; unset means production (app.config.ts). */
  variant: string | undefined;
  /** The EAS Update channel baked into the binary by its build profile (eas.json). */
  channel: string | null;
  /** `__DEV__`: the bundle is served by Metro. */
  dev: boolean;
}

/**
 * Where this build reports errors, or null when it reports nothing. The
 * channel decides, not the variant: the `preview` and `production` profiles
 * both build the production variant, and only the channel (native, set at
 * build time) tells them apart, also after an EAS Update. Seibi Dev, a
 * Metro bundle, a build without a DSN and a build no EAS profile made (no
 * channel) report nothing.
 */
export function sentryEnvironment({ dsn, variant, channel, dev }: SentryBuild): SentryEnvironment | null {
  if (dev || !dsn?.trim() || variant === 'development') return null;
  if (channel === 'preview' || channel === 'production') return channel;
  return null;
}
