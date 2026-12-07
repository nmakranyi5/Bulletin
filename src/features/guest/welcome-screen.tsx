import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../../../lib/app-theme';
import { useT } from '../../../lib/i18n';
import { LanguageToggle } from '../../components/language-toggle';
import { useIsCompact } from '../../hooks/use-compact';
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
  const compact = useIsCompact();
  const local = useLocalStyles(compact);

  return (
    <SafeAreaView style={shared.authContainer}>
      {/* Scrolls on very short screens instead of letting the text run into the buttons. */}
      <ScrollView
        style={local.scroll}
        contentContainerStyle={local.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={[shared.authColumn, local.column]}>
          <View style={local.hero}>
            <Text style={local.logo}>bulletin.</Text>
            <Text style={local.pitch}>{t('welcome.pitch')}</Text>
            <Text style={local.trades}>{t('welcome.trades')}</Text>
            <Text style={local.about}>{t('welcome.about')}</Text>
          </View>

          <View style={local.actions}>
            <Pressable style={shared.authButton} onPress={onTry} accessibilityRole="button">
              <Text style={shared.authButtonText}>{t('welcome.try')}</Text>
            </Pressable>

            <Pressable style={local.secondary} onPress={onCreate} accessibilityRole="button">
              <Text style={local.secondaryText}>{t('welcome.create')}</Text>
            </Pressable>

            <Pressable
              style={local.loginRow}
              onPress={onLogIn}
              accessibilityRole="link"
              hitSlop={8}
            >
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
      </ScrollView>
    </SafeAreaView>
  );
}

function useLocalStyles(compact: boolean) {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        scroll: { width: '100%' },
        scrollContent: { flexGrow: 1, alignItems: 'center' },
        column: { paddingHorizontal: 28, justifyContent: 'space-between' },
        // Starts near the top (the buttons stay at the bottom) instead of floating mid-screen.
        hero: { flex: 1, justifyContent: 'flex-start', paddingTop: compact ? 16 : 36 },
        logo: {
          fontSize: compact ? 52 : 64,
          fontWeight: '900',
          letterSpacing: compact ? -2.4 : -3,
          color: c.text,
        },
        pitch: {
          marginTop: 10,
          fontSize: compact ? 21 : 24,
          lineHeight: compact ? 26 : 30,
          fontWeight: '700',
          letterSpacing: -0.5,
          // Full-strength text: the old gray was hard to read on a phone in sunlight.
          color: c.text,
          maxWidth: 320,
        },
        trades: {
          marginTop: 18,
          fontSize: 19,
          lineHeight: 26,
          fontWeight: '800',
          letterSpacing: -0.3,
          color: c.text,
          maxWidth: 340,
        },
        about: {
          marginTop: 10,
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
    [c, compact]
  );
}
