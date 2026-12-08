import { useLocalSearchParams, useRouter } from 'expo-router';
import { BellOff, CircleCheck } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../../../lib/app-theme';
import { useT } from '../../../lib/i18n';
import { unsubscribeWithToken } from '../../../lib/notifications';
import { LanguageToggle } from '../../components/language-toggle';
import { useSharedStyles } from '../../styles/shared';

// bulletinjobs.co/unsubscribe?t=...: the page the "turn off email alerts" link in each email
// opens. It asks first (so a mail scanner opening the link can't switch anything off), then
// does it. Works without signing in.
export function UnsubscribeScreen() {
  const c = useTheme().colors;
  const t = useT();
  const shared = useSharedStyles();
  const local = useLocalStyles();
  const router = useRouter();
  const params = useLocalSearchParams<{ t?: string | string[] }>();
  const token = Array.isArray(params.t) ? params.t[0] : params.t;
  const [state, setState] = useState<'ask' | 'working' | 'done' | 'invalid' | 'error'>(
    token ? 'ask' : 'invalid'
  );

  const confirm = async () => {
    if (!token) return;
    setState('working');
    const result = await unsubscribeWithToken(token);
    setState(result === 'ok' ? 'done' : result);
  };

  const open = () => router.replace('/');
  const done = state === 'done';
  const bad = state === 'invalid' || state === 'error';

  return (
    <SafeAreaView style={local.root}>
      <View style={local.card}>
        <Text style={shared.logo}>bulletin.</Text>
        <View style={local.iconCircle}>
          {done ? (
            <CircleCheck size={28} color={c.onAccent} strokeWidth={2.2} />
          ) : (
            <BellOff size={28} color={c.onAccent} strokeWidth={2.2} />
          )}
        </View>
        <Text accessibilityRole="header" style={local.title}>
          {done ? t('unsub.doneTitle') : bad ? t('unsub.badTitle') : t('unsub.title')}
        </Text>
        <Text style={local.body}>
          {done
            ? t('unsub.doneBody')
            : state === 'invalid'
              ? t('unsub.invalid')
              : state === 'error'
                ? t('unsub.error')
                : t('unsub.body')}
        </Text>

        {(state === 'ask' || state === 'working' || state === 'error') && (
          <Pressable
            style={[local.primary, state === 'working' && { opacity: 0.6 }]}
            onPress={confirm}
            disabled={state === 'working'}
            accessibilityRole="button"
          >
            <Text style={local.primaryText}>
              {state === 'working'
                ? t('common.pleaseWait')
                : state === 'error'
                  ? t('loading.retry')
                  : t('unsub.confirm')}
            </Text>
          </Pressable>
        )}
        <Pressable
          style={done || bad ? local.primary : local.secondary}
          onPress={open}
          accessibilityRole="button"
        >
          <Text style={done || bad ? local.primaryText : local.secondaryText}>
            {t('unsub.open')}
          </Text>
        </Pressable>
        <View style={{ marginTop: 18 }}>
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
        root: { flex: 1, backgroundColor: c.bg, justifyContent: 'center', padding: 24 },
        card: {
          width: '100%',
          maxWidth: 460,
          alignSelf: 'center',
          alignItems: 'center',
          backgroundColor: c.surface,
          borderRadius: 22,
          padding: 28,
        },
        iconCircle: {
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: c.accent,
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: 18,
          marginBottom: 14,
        },
        title: { fontSize: 22, fontWeight: '800', color: c.text, textAlign: 'center' },
        body: {
          marginTop: 8,
          fontSize: 15,
          lineHeight: 21,
          color: c.textSecondary,
          textAlign: 'center',
        },
        primary: {
          alignSelf: 'stretch',
          marginTop: 18,
          paddingVertical: 14,
          borderRadius: 14,
          alignItems: 'center',
          backgroundColor: c.accent,
        },
        primaryText: { fontSize: 15, fontWeight: '700', color: c.onAccent },
        secondary: {
          alignSelf: 'stretch',
          marginTop: 4,
          paddingVertical: 12,
          alignItems: 'center',
        },
        secondaryText: { fontSize: 15, fontWeight: '600', color: c.textSecondary },
      }),
    [c]
  );
}
