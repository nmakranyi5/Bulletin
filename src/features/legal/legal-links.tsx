import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text } from 'react-native';

import { useTheme } from '../../../lib/app-theme';
import { useT } from '../../../lib/i18n';
import { useSharedStyles } from '../../styles/shared';

// "Privacy Policy · Terms of Service" (welcome screen footer).
export function LegalLinks() {
  const t = useT();
  const router = useRouter();
  const shared = useSharedStyles();
  const local = useLocalStyles();

  return (
    <Text style={[shared.subtitle, local.center]}>
      <Text
        style={local.link}
        onPress={() => router.push('/privacy' as any)}
        accessibilityRole="link"
      >
        {t('legal.privacy')}
      </Text>
      {'   ·   '}
      <Text
        style={local.link}
        onPress={() => router.push('/terms' as any)}
        accessibilityRole="link"
      >
        {t('legal.terms')}
      </Text>
    </Text>
  );
}

// "By creating an account you agree to the Terms of Service and the Privacy Policy." (sign-up)
export function LegalAgree() {
  const t = useT();
  const router = useRouter();
  const shared = useSharedStyles();
  const local = useLocalStyles();

  // The sentence has {terms} and {privacy} where the links go (their order differs by language).
  const parts = t('legal.agree').split(/(\{terms\}|\{privacy\})/);

  return (
    <Text style={[shared.subtitle, local.center, local.agree]}>
      {parts.map((part, i) => {
        if (part === '{terms}') {
          return (
            <Text
              key={i}
              style={local.link}
              onPress={() => router.push('/terms' as any)}
              accessibilityRole="link"
            >
              {t('legal.terms')}
            </Text>
          );
        }
        if (part === '{privacy}') {
          return (
            <Text
              key={i}
              style={local.link}
              onPress={() => router.push('/privacy' as any)}
              accessibilityRole="link"
            >
              {t('legal.privacy')}
            </Text>
          );
        }
        return part;
      })}
    </Text>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        center: { textAlign: 'center', marginTop: 0, lineHeight: 26 },
        agree: { marginTop: 14, fontSize: 13, lineHeight: 19 },
        link: { color: c.text, fontWeight: '700', textDecorationLine: 'underline' },
      }),
    [c]
  );
}
