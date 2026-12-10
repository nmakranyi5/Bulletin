import { Alert, Linking, Platform } from 'react-native';

import { t } from './i18n/core';

export const SUPPORT_EMAIL = 'support@bulletinjobs.co';
export const SUPPORT_PHONE = '+14089094256';
export const SUPPORT_PHONE_DISPLAY = '(408) 909-4256';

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

// Asks whether to call or text support, then opens the phone's call or messages app. A computer
// can't do either, so there (and if the phone can't open the link) the number is shown instead.
export async function phoneSupport() {
  const open = async (url: string) => {
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.location.href = url;
        return;
      }
      if (await Linking.canOpenURL(url)) {
        await Linking.openURL(url);
        return;
      }
    } catch {
      // fall through to showing the number
    }
    showNumber();
  };
  const showNumber = () =>
    Alert.alert(t('support.phoneTitle'), t('support.phoneBody', { phone: SUPPORT_PHONE_DISPLAY }));

  const touch =
    Platform.OS !== 'web' ||
    (typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches);
  if (!touch) {
    showNumber();
    return;
  }
  Alert.alert(t('support.phoneTitle'), SUPPORT_PHONE_DISPLAY, [
    { text: t('support.call'), onPress: () => open(`tel:${SUPPORT_PHONE}`) },
    { text: t('support.text'), onPress: () => open(`sms:${SUPPORT_PHONE}`) },
    { text: t('common.cancel'), style: 'cancel' },
  ]);
}
