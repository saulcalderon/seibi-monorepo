import { describe, expect, it } from 'vitest';

import { sentryEnvironment } from './sentry-config';

const DSN = 'https://public@o0.ingest.sentry.io/0';
const RELEASE = { dsn: DSN, variant: 'production', channel: 'production', dev: false };

describe('sentryEnvironment', () => {
  it('reports a production build to «production» and a preview build to «preview»', () => {
    expect(sentryEnvironment(RELEASE)).toBe('production');
    expect(sentryEnvironment({ ...RELEASE, channel: 'preview' })).toBe('preview');
  });

  it('never reports Seibi Dev, whatever its channel', () => {
    expect(sentryEnvironment({ ...RELEASE, variant: 'development', channel: 'development' })).toBeNull();
    expect(sentryEnvironment({ ...RELEASE, variant: 'development', channel: 'preview' })).toBeNull();
  });

  it('never reports a bundle served by Metro', () => {
    expect(sentryEnvironment({ ...RELEASE, dev: true })).toBeNull();
  });

  it('does nothing without a DSN', () => {
    expect(sentryEnvironment({ ...RELEASE, dsn: undefined })).toBeNull();
    expect(sentryEnvironment({ ...RELEASE, dsn: '' })).toBeNull();
    expect(sentryEnvironment({ ...RELEASE, dsn: '   ' })).toBeNull();
  });

  it('does not report a build that no EAS profile made (no channel, or an unknown one)', () => {
    expect(sentryEnvironment({ ...RELEASE, channel: null })).toBeNull();
    expect(sentryEnvironment({ ...RELEASE, channel: 'development' })).toBeNull();
    expect(sentryEnvironment({ ...RELEASE, channel: 'staging' })).toBeNull();
  });

  it('treats an unset variant as production, like app.config.ts', () => {
    expect(sentryEnvironment({ ...RELEASE, variant: undefined })).toBe('production');
  });
});
