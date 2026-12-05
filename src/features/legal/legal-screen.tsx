import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../../../lib/app-theme';
import { useI18n } from '../../../lib/i18n';
import { legalDoc } from '../../../lib/legal-content';
import { LanguageToggle } from '../../components/language-toggle';
import { useSharedStyles } from '../../styles/shared';

// The Privacy Policy and Terms of Service pages (bulletinjobs.co/privacy and /terms). They work
// signed out, are readable on a phone or a desktop, and follow the app's language and theme.
export function LegalScreen({ kind }: { kind: 'privacy' | 'terms' }) {
  const { language, t } = useI18n();
  const c = useTheme().colors;
  const shared = useSharedStyles();
  const local = useLocalStyles();
  const router = useRouter();
  const doc = legalDoc(kind, language);
  const other = kind === 'privacy' ? 'terms' : 'privacy';

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <SafeAreaView style={local.root}>
      <ScrollView
        contentContainerStyle={local.scroll}
        showsVerticalScrollIndicator={false}
        accessibilityLabel={doc.title}
      >
        <View style={local.column}>
          <Pressable style={local.backRow} onPress={goBack} accessibilityRole="button" hitSlop={10}>
            <ArrowLeft size={18} color={c.textSecondary} strokeWidth={2.4} />
            <Text style={[shared.subtitle, local.backText]}>{t('legal.back')}</Text>
          </Pressable>

          <Text style={shared.logo}>bulletin.</Text>
          <Text accessibilityRole="header" style={local.title}>
            {doc.title}
          </Text>
          <Text style={local.updated}>{doc.updated}</Text>
          <Text style={local.intro}>{doc.intro}</Text>

          {doc.sections.map((section, i) => (
            <View key={section.title} style={local.section}>
              <Text accessibilityRole="header" style={local.heading}>
                {i + 1}. {section.title}
              </Text>
              {(section.body ?? []).map((p, j) => (
                <Text key={j} style={local.paragraph}>
                  {p}
                </Text>
              ))}
              {(section.bullets ?? []).map((b, j) => (
                <View key={j} style={local.bulletRow}>
                  <Text style={local.bulletDot}>•</Text>
                  <Text style={[local.paragraph, local.bulletText]}>{b}</Text>
                </View>
              ))}
            </View>
          ))}

          <View style={local.footer}>
            <Pressable
              onPress={() => router.replace(`/${other}` as any)}
              accessibilityRole="link"
              hitSlop={8}
            >
              <Text style={local.footerLink}>
                {other === 'privacy' ? t('legal.privacy') : t('legal.terms')}
              </Text>
            </Pressable>
            <View style={{ marginTop: 18 }}>
              <LanguageToggle />
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        root: { flex: 1, backgroundColor: c.bg },
        scroll: { alignItems: 'center', paddingHorizontal: 22, paddingTop: 12, paddingBottom: 48 },
        column: { width: '100%', maxWidth: 680 },
        backRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 14 },
        backText: { marginTop: 0, fontWeight: '600' },
        title: {
          marginTop: 14,
          fontSize: 30,
          lineHeight: 36,
          fontWeight: '800',
          letterSpacing: -0.8,
          color: c.text,
        },
        updated: { marginTop: 6, fontSize: 13, color: c.textSecondary },
        intro: { marginTop: 16, fontSize: 16, lineHeight: 24, color: c.text },
        section: { marginTop: 26 },
        heading: {
          fontSize: 18,
          lineHeight: 24,
          fontWeight: '800',
          letterSpacing: -0.3,
          color: c.text,
        },
        paragraph: { marginTop: 8, fontSize: 15, lineHeight: 23, color: c.textStrong },
        bulletRow: { flexDirection: 'row', marginTop: 8, paddingRight: 4 },
        bulletDot: { width: 18, fontSize: 15, lineHeight: 23, color: c.textSecondary },
        bulletText: { flex: 1, marginTop: 0 },
        footer: {
          marginTop: 40,
          paddingTop: 20,
          borderTopWidth: 1,
          borderTopColor: c.border,
          alignItems: 'center',
        },
        footerLink: {
          fontSize: 15,
          fontWeight: '700',
          color: c.text,
          textDecorationLine: 'underline',
        },
      }),
    [c]
  );
}
