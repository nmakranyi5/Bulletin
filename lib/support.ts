import { Alert, Linking, Platform } from 'react-native';

import { t } from './i18n/core';

export const SUPPORT_EMAIL = 'support@bulletinjobs.co';

// Opens the person's email app addressed to support. If that isn't possible (no mail app set
// up), shows the address so it can be copied.
export async function contactSupport() {
  const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('bulletin.')}`;
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      // Same tab: a mail link opens the mail app and leaves this page where it is.
      window.location.href = url;
      return;
    }
    if (await Linking.canOpenURL(url)) {
      await Linking.openURL(url);
      return;
    }
  } catch {
    // fall through to showing the address
  }
  Alert.alert(t('support.title'), t('support.noMailApp', { email: SUPPORT_EMAIL }));
}
