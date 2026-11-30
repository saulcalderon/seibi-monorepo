// Expo's default Metro config (it finds the pnpm monorepo on its own), with
// Sentry's serializer on top: it gives each bundle and its source map the same
// debug ID, so Sentry matches a stack trace to its source map for an EAS
// Build and an EAS Update alike (SEI-45). Babel is untouched (Unistyles'
// plugin and the React Compiler, babel.config.js).
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
