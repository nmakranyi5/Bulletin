import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../../../lib/app-theme';
import { useT } from '../../../lib/i18n';
import { LanguageToggle } from '../../components/language-toggle';
import { LegalLinks } from '../legal/legal-links';
import { useSharedStyles } from '../../styles/shared';

// The first screen a signed-out visitor sees.
export function WelcomeScreen({
  onTry,
  onCreate,
  onLogIn,
}: {
  onTry: () => void;
  onCreate: () => void;
  onLogIn: () => void;
}) {
  const t = useT();
  const shared = useSharedStyles();
  const local = useLocalStyles();

  return (
    <SafeAreaView style={shared.authContainer}>
      <View style={[shared.authColumn, local.column]}>
        <View style={local.hero}>
          <Text style={local.logo}>bulletin.</Text>
          <Text style={local.pitch}>{t('welcome.pitch')}</Text>
          <Text style={local.about}>{t('welcome.about')}</Text>
        </View>

        <View style={local.actions}>
          <Pressable style={shared.authButton} onPress={onTry} accessibilityRole="button">
            <Text style={shared.authButtonText}>{t('welcome.try')}</Text>
          </Pressable>

          <Pressable style={local.secondary} onPress={onCreate} accessibilityRole="button">
            <Text style={local.secondaryText}>{t('welcome.create')}</Text>
          </Pressable>

          <Pressable style={local.loginRow} onPress={onLogIn} accessibilityRole="link" hitSlop={8}>
            <Text style={[shared.subtitle, local.loginText]}>
              {t('welcome.haveAccount')} <Text style={local.loginLink}>{t('welcome.logIn')}</Text>
            </Text>
          </Pressable>
        </View>

        <View style={local.footer}>
          <LegalLinks />
          <View style={{ height: 14 }} />
          <LanguageToggle />
        </View>
      </View>
    </SafeAreaView>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        column: { paddingHorizontal: 28, justifyContent: 'space-between' },
        hero: { flex: 1, justifyContent: 'center' },
        logo: {
          fontSize: 64,
          fontWeight: '900',
          letterSpacing: -3,
          color: c.text,
        },
        pitch: {
          marginTop: 10,
          fontSize: 24,
          lineHeight: 30,
          fontWeight: '700',
          letterSpacing: -0.5,
          color: c.textSecondary,
          maxWidth: 320,
        },
        about: {
          marginTop: 14,
          fontSize: 16,
          lineHeight: 23,
          fontWeight: '500',
          color: c.textStrong,
          maxWidth: 340,
        },
        actions: { paddingBottom: 12 },
        secondary: {
          marginTop: 12,
          paddingVertical: 14,
          borderRadius: 14,
          alignItems: 'center',
          borderWidth: 1.5,
          borderColor: c.borderStrong,
          backgroundColor: 'transparent',
        },
        secondaryText: { fontSize: 16, fontWeight: '700', color: c.text },
        loginRow: { marginTop: 18, alignItems: 'center' },
        loginText: { marginTop: 0, textAlign: 'center' },
        loginLink: { color: c.text, fontWeight: '700', textDecorationLine: 'underline' },
        footer: { paddingBottom: 18, paddingTop: 12 },
      }),
    [c]
  );
}
