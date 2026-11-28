import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../lib/app-theme';
import { useT } from '../../lib/i18n';
import { supabase } from '../../lib/supabase';
import { useSharedStyles } from '../styles/shared';

// "Loading..." that doesn't hang forever: if it takes a long time (a lost connection, the
// server being slow or paused), it says so and offers to try again or sign out.
export function LoadingScreen({
  onRetry,
  slowAfterMs = 10_000,
}: {
  onRetry: () => void;
  slowAfterMs?: number;
}) {
  const t = useT();
  const shared = useSharedStyles();
  const local = useLocalStyles();
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setSlow(true), slowAfterMs);
    return () => clearTimeout(id);
  }, [slowAfterMs]);

  return (
    <View style={local.container}>
      <Text style={shared.subtitle}>{t('common.loading')}</Text>
      {slow && (
        <>
          <Text style={local.message}>{t('loading.slow')}</Text>
          <Pressable
            style={shared.refreshButton}
            onPress={() => {
              setSlow(false);
              onRetry();
            }}
            accessibilityRole="button"
          >
            <Text style={shared.refreshText}>{t('loading.retry')}</Text>
          </Pressable>
          <Pressable onPress={() => supabase.auth.signOut()} accessibilityRole="button">
            <Text style={local.signOut}>{t('profile.signOut')}</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        container: {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: c.bg,
          paddingHorizontal: 32,
          gap: 14,
        },
        message: {
          fontSize: 14,
          lineHeight: 20,
          color: c.textSecondary,
          textAlign: 'center',
        },
        signOut: {
          fontSize: 14,
          fontWeight: '600',
          color: c.textSecondary,
          paddingVertical: 8,
        },
      }),
    [c]
  );
}
