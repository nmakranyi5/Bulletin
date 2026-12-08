import { Stack } from 'expo-router';
import Head from 'expo-router/head';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { ThemeProvider, useTheme } from '../../lib/app-theme';
import { I18nProvider } from '../../lib/i18n';
import { initMonitoring, withMonitoring } from '../../lib/monitoring';
import { startPwa } from '../../lib/pwa';
import { installWebAlert, WebAlertHost } from '../../lib/web-alert';
import { captchaEnabled } from '../../lib/captcha';
import { StatusBanners } from '../components/status-banners';
import { CaptchaHost } from '../components/captcha-host';

// Reports crashes to Sentry (only when a key is set; see lib/monitoring.ts).
initMonitoring();
// On the web, make Alert.alert show real dialogs (it's a no-op there otherwise).
installWebAlert();
// On the web: lets the app be installed to the home screen / desktop.
startPwa();

function ThemedStack() {
  const { mode, colors } = useTheme();

  // Web: colour the page itself too (the strips around the app on a phone), so a theme picked in
  // the app, not just the phone's setting, carries through.
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.backgroundColor = colors.bg;
      document.body.style.backgroundColor = colors.bg;
    }
  }, [colors.bg]);

  return (
    <>
      {/* Web only: on iOS/Android Head needs a handoff origin and throws without one. */}
      {Platform.OS === 'web' && (
        <Head>
          <title>bulletin.</title>
        </Head>
      )}
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="privacy" />
        <Stack.Screen name="terms" />
        <Stack.Screen name="unsubscribe" />
      </Stack>
      <WebAlertHost />
      <StatusBanners />
      {captchaEnabled && <CaptchaHost />}
    </>
  );
}

function RootLayout() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <ThemedStack />
      </I18nProvider>
    </ThemeProvider>
  );
}

export default withMonitoring(RootLayout);
