import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../../lib/app-theme';
import { useT } from '../../../lib/i18n';
import { supabase } from '../../../lib/supabase';
import { useSharedStyles } from '../../styles/shared';

// The application couldn't be loaded: say why (and that it is usually a database update that has
// not been run) instead of leaving a spinner on screen.
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const t = useT();
  const c = useTheme().colors;
  const shared = useSharedStyles();
  const local = useMemo(
    () =>
      StyleSheet.create({
        container: {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: c.bg,
          paddingHorizontal: 32,
          gap: 12,
        },
        title: { fontSize: 20, fontWeight: '800', color: c.text, textAlign: 'center' },
        body: { fontSize: 14, lineHeight: 20, color: c.textSecondary, textAlign: 'center' },
        detail: { fontSize: 12, lineHeight: 17, color: c.muted, textAlign: 'center' },
        signOut: { fontSize: 14, fontWeight: '600', color: c.textSecondary, paddingVertical: 8 },
      }),
    [c]
  );

  return (
    <View style={local.container}>
      <Text style={local.title}>{t('emp.loadError.title')}</Text>
      <Text style={local.body}>{t('emp.loadError.body')}</Text>
      <Text style={local.detail} selectable>
        {message}
      </Text>
      <Pressable style={shared.refreshButton} onPress={onRetry} accessibilityRole="button">
        <Text style={shared.refreshText}>{t('loading.retry')}</Text>
      </Pressable>
      <Pressable onPress={() => supabase.auth.signOut()} accessibilityRole="button">
        <Text style={local.signOut}>{t('emp.signOut')}</Text>
      </Pressable>
    </View>
  );
}
