import { useMemo } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../../lib/app-theme';
import { useT } from '../../../lib/i18n';
import { useSharedStyles } from '../../styles/shared';

export type WallReason = 'like' | 'unlock' | 'interests' | 'messages' | 'profile';

// The soft wall: shown when a guest tries something that needs an account.
export function GuestWall({
  reason,
  onCreate,
  onLogIn,
  onClose,
  approval = false,
}: {
  reason: WallReason | null;
  onCreate: () => void;
  onLogIn: () => void;
  onClose: () => void;
  // An employer waiting for approval rather than a guest.
  approval?: boolean;
}) {
  const t = useT();
  const shared = useSharedStyles();
  const local = useLocalStyles();

  return (
    <Modal visible={!!reason} transparent animationType="fade" onRequestClose={onClose}>
      <View style={local.overlay}>
        <View style={local.card}>
          <Text style={local.title}>
            {approval ? t('emp.wall.title') : t(`wall.${reason ?? 'like'}`)}
          </Text>
          <Text style={local.body}>{approval ? t('emp.wall.body') : t('wall.body')}</Text>

          <Pressable style={shared.authButton} onPress={onCreate} accessibilityRole="button">
            <Text style={shared.authButtonText}>
              {approval ? t('emp.wall.button') : t('guest.createFree')}
            </Text>
          </Pressable>

          {!approval && (
            <Pressable style={local.link} onPress={onLogIn} accessibilityRole="button">
              <Text style={local.linkText}>{t('wall.login')}</Text>
            </Pressable>
          )}

          <Pressable style={local.laterLink} onPress={onClose} accessibilityRole="button">
            <Text style={local.laterText}>{approval ? t('emp.wall.later') : t('wall.later')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        overlay: {
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.5)',
          justifyContent: 'center',
          paddingHorizontal: 24,
        },
        card: {
          width: '100%',
          maxWidth: 440,
          alignSelf: 'center',
          backgroundColor: c.surface,
          borderRadius: 24,
          padding: 24,
        },
        title: { fontSize: 24, fontWeight: '900', letterSpacing: -0.6, color: c.text },
        body: {
          marginTop: 8,
          marginBottom: 6,
          fontSize: 15,
          lineHeight: 21,
          color: c.textSecondary,
        },
        link: { alignItems: 'center', paddingTop: 16 },
        // A little more air above "Keep looking", so it's clearly the quiet way out.
        laterLink: { alignItems: 'center', paddingTop: 30, paddingBottom: 4 },
        linkText: { fontSize: 15, fontWeight: '700', color: c.text },
        laterText: { fontSize: 14, fontWeight: '600', color: c.textSecondary },
      }),
    [c]
  );
}
