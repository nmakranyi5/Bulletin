import { ArrowLeft, Briefcase, HardHat } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../../../lib/app-theme';
import { useT } from '../../../lib/i18n';
import { useSharedStyles } from '../../styles/shared';

export type GuestRole = 'seeker' | 'recruiter';

// Step 1 of "Try it out": which side of the app to preview.
export function SideScreen({
  onPick,
  onBack,
}: {
  onPick: (role: GuestRole) => void;
  onBack: () => void;
}) {
  const t = useT();
  const c = useTheme().colors;
  const shared = useSharedStyles();
  const local = useLocalStyles();

  const options: { role: GuestRole; title: string; hint: string; Icon: typeof HardHat }[] = [
    { role: 'seeker', title: t('guest.seeker'), hint: t('guest.seekerHint'), Icon: HardHat },
    {
      role: 'recruiter',
      title: t('guest.recruiter'),
      hint: t('guest.recruiterHint'),
      Icon: Briefcase,
    },
  ];

  return (
    <SafeAreaView style={shared.authContainer}>
      <View style={[shared.authColumn, local.column]}>
        <Pressable style={local.back} onPress={onBack} accessibilityRole="button" hitSlop={10}>
          <ArrowLeft size={18} color={c.textSecondary} strokeWidth={2.4} />
          <Text style={[shared.subtitle, local.backText]}>{t('common.back')}</Text>
        </Pressable>

        <View style={local.body}>
          <Text style={local.title}>{t('guest.sideTitle')}</Text>
          <Text style={local.sub}>{t('guest.sideSub')}</Text>

          <View style={local.options}>
            {options.map(({ role, title, hint, Icon }) => (
              <Pressable
                key={role}
                style={local.option}
                onPress={() => onPick(role)}
                accessibilityRole="button"
              >
                <View style={local.iconCircle}>
                  <Icon size={26} color={c.onAccent} strokeWidth={2.2} />
                </View>
                <View style={local.optionText}>
                  <Text style={local.optionTitle}>{title}</Text>
                  <Text style={local.optionHint}>{hint}</Text>
                </View>
              </Pressable>
            ))}
          </View>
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
        column: { paddingHorizontal: 28 },
        back: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12 },
        backText: { marginTop: 0, fontWeight: '600' },
        body: { flex: 1, justifyContent: 'center', paddingBottom: 40 },
        title: { fontSize: 32, fontWeight: '900', letterSpacing: -1, color: c.text },
        sub: { marginTop: 10, fontSize: 16, lineHeight: 22, color: c.textSecondary },
        options: { marginTop: 28, gap: 14 },
        option: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 16,
          padding: 18,
          borderRadius: 20,
          borderWidth: 1.5,
          borderColor: c.borderStrong,
          backgroundColor: c.surface,
        },
        iconCircle: {
          width: 52,
          height: 52,
          borderRadius: 26,
          backgroundColor: c.accent,
          alignItems: 'center',
          justifyContent: 'center',
        },
        optionText: { flex: 1 },
        optionTitle: { fontSize: 19, fontWeight: '800', letterSpacing: -0.3, color: c.text },
        optionHint: { marginTop: 3, fontSize: 14, color: c.textSecondary },
      }),
    [c]
  );
}
