// Metro (the bundler) settings. Sentry's version of the Expo default adds a unique id to each
// bundle and its source map so error traces from the live site can be shown with real file and
// line names (see "Error monitoring" in the README).
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
