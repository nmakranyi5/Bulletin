// Error monitoring (Sentry): sends crashes and unexpected errors from the live app to our
// Sentry project so we hear about problems before users have to tell us.
//
// It is off unless EXPO_PUBLIC_SENTRY_DSN is set (the deploy workflow sets it; local runs and
// tests send nothing). Privacy: no personal details are attached (sendDefaultPii is off), session
// replay is not used (the app has private chats and ID documents), and web addresses in the
// request trail are cut down to the path so search terms and ids never leave the device.

import * as Sentry from '@sentry/react-native';
import { Platform } from 'react-native';

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN || '';
export const monitoringEnabled = DSN.length > 0;

let started = false;

// Cut "https://x.supabase.co/rest/v1/profiles?username=eq.sam" down to ".../rest/v1/profiles".
function stripQuery(value: unknown): unknown {
  return typeof value === 'string' ? value.split('?')[0].split('#')[0] : value;
}

export function initMonitoring() {
  if (!monitoringEnabled || started) return;
  // The static export runs this file once on a server to pre-render the page: nothing to watch there.
  if (Platform.OS === 'web' && typeof window === 'undefined') return;
  started = true;

  Sentry.init({
    dsn: DSN,
    environment: __DEV__ ? 'development' : 'production',
    release: process.env.EXPO_PUBLIC_RELEASE || undefined,
    sendDefaultPii: false,
    // Every trace while developing; a tenth of real traffic once it is live.
    tracesSampleRate: __DEV__ ? 1.0 : 0.1,
    enableLogs: true,
    beforeBreadcrumb(breadcrumb) {
      if (breadcrumb.category === 'fetch' || breadcrumb.category === 'xhr') {
        if (breadcrumb.data) breadcrumb.data.url = stripQuery(breadcrumb.data.url);
      } else if (breadcrumb.category === 'navigation' && breadcrumb.data) {
        breadcrumb.data.from = stripQuery(breadcrumb.data.from);
        breadcrumb.data.to = stripQuery(breadcrumb.data.to);
      }
      return breadcrumb;
    },
  });
}

// Wraps the root screen so render errors are caught and reported. A plain pass-through when off.
export function withMonitoring<P extends Record<string, unknown>>(
  Component: React.ComponentType<P>
) {
  return monitoringEnabled ? Sentry.wrap(Component) : Component;
}
