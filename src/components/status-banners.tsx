import { RefreshCw, WifiOff } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { reloadApp, useOnline, useUpdateAvailable } from '../../lib/app-update';
import { useTheme } from '../../lib/app-theme';
import { useT } from '../../lib/i18n';

// Two small notes at the top of the web app: "you're offline" while there is no connection, and
// "a new version is out" with a Refresh button (see lib/app-update.ts). Mount once, near the
// root. Draws nothing on phones or when there is nothing to say.
export function StatusBanners() {
  const c = useTheme().colors;
  const t = useT();
  const local = useLocalStyles();
  const online = useOnline();
  const updateAvailable = useUpdateAvailable();
  const [dismissed, setDismissed] = useState(false);

  // A newer build than the one they dismissed is a new reason to ask again.
  useEffect(() => {
    if (!updateAvailable) setDismissed(false);
  }, [updateAvailable]);

  if (Platform.OS !== 'web') return null;
  const showUpdate = updateAvailable && !dismissed;
  if (online && !showUpdate) return null;

  return (
    <View style={local.wrap} pointerEvents="box-none">
      {!online && (
        <View style={local.pill} accessibilityRole="alert">
          <WifiOff size={16} color={c.onAccent} strokeWidth={2.4} />
          <Text style={local.text}>{t('status.offline')}</Text>
        </View>
      )}
      {showUpdate && (
        <View style={local.pill} accessibilityRole="alert">
          <RefreshCw size={16} color={c.onAccent} strokeWidth={2.4} />
          <Text style={local.text}>{t('status.updateAvailable')}</Text>
          <Pressable onPress={reloadApp} accessibilityRole="button" style={local.action}>
            <Text style={local.actionText}>{t('status.refresh')}</Text>
          </Pressable>
          <Pressable
            onPress={() => setDismissed(true)}
            accessibilityRole="button"
            accessibilityLabel={t('status.later')}
            hitSlop={8}
          >
            <Text style={local.later}>{t('status.later')}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;
  return useMemo(
    () =>
      StyleSheet.create({
        wrap: {
          position: 'absolute',
          top: 10,
          left: 0,
          right: 0,
          alignItems: 'center',
          gap: 8,
          paddingHorizontal: 12,
          zIndex: 1000,
        },
        pill: {
          flexDirection: 'row',
          alignItems: 'center',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: 8,
          maxWidth: 520,
          backgroundColor: c.accent,
          paddingVertical: 9,
          paddingHorizontal: 14,
          borderRadius: 16,
          shadowColor: '#000',
          shadowOpacity: 0.18,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 2 },
        },
        text: { fontSize: 14, fontWeight: '600', color: c.onAccent, flexShrink: 1 },
        action: {
          backgroundColor: c.onAccent,
          paddingVertical: 5,
          paddingHorizontal: 12,
          borderRadius: 12,
        },
        actionText: { fontSize: 14, fontWeight: '700', color: c.accent },
        later: { fontSize: 14, fontWeight: '600', color: c.onAccent, opacity: 0.8 },
      }),
    [c]
  );
}
