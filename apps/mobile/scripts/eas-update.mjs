#!/usr/bin/env node
/**
 * eas-update: publishes an EAS Update to the `preview` or `production`
 * channel, then uploads its source maps to Sentry, so errors from the update
 * have readable stack traces (SEI-45). EAS Build uploads a build's own source
 * maps; an update needs this second step.
 *
 *   pnpm update:preview --message "Fix the Mileage field"
 *   pnpm update:production --message "…"
 *
 * Extra arguments go to `eas update`. The channel's EAS environment of the
 * same name supplies the EXPO_PUBLIC_* values (the DSN included). The upload
 * needs SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT in the shell: an EAS
 * secret can't be read outside EAS, so export the token yourself. With none
 * of the three the update still ships and the script says the upload was
 * skipped; with only some, it stops before publishing.
 */
import { spawnSync } from 'node:child_process';

const [channel, ...args] = process.argv.slice(2);
if (channel !== 'preview' && channel !== 'production') {
  console.error('Usage: node scripts/eas-update.mjs <preview|production> [eas update arguments]');
  process.exit(1);
}

function run(command, commandArgs) {
  const result = spawnSync(command, commandArgs, { stdio: 'inherit' });
  if (result.error) {
    console.error(`Could not run ${command}: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}

// The upload needs all three; with only some of them it would fail after
// the update has shipped, so stop before publishing anything.
const sentryVars = ['SENTRY_AUTH_TOKEN', 'SENTRY_ORG', 'SENTRY_PROJECT'];
const missing = sentryVars.filter((name) => !process.env[name]);
if (missing.length > 0 && missing.length < sentryVars.length) {
  console.error(`Set ${missing.join(' and ')} too, or none of ${sentryVars.join(', ')} to publish without the upload.`);
  process.exit(1);
}

// `eas update` exports the bundles and their source maps to dist/.
run('eas', ['update', '--channel', channel, '--environment', channel, ...args]);

if (missing.length > 0) {
  console.warn(
    '\n⚠️  Sentry is not set up in this shell: the update shipped, but its source maps were not uploaded, ' +
      'so its stack traces in Sentry stay minified. Export SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT, ' +
      'then run `pnpm sentry:sourcemaps` before the next update replaces dist/.',
  );
  process.exit(0);
}
run('pnpm', ['sentry:sourcemaps']);
