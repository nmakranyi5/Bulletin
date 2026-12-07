import AsyncStorage from '@react-native-async-storage/async-storage';
import { Download, Share } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../lib/app-theme';
import { useT } from '../../../lib/i18n';
import { usePwaInstall } from '../../hooks/use-pwa-install';

const key = (userId: string) => `bulletin.install-nudge.${userId}`;

// Wait a moment after everything else has cleared, so it never lands on top of another popup.
const DELAY_MS = 2500;

// Tells people on the web version, once per account on this device, that they can put
// bulletin. on their home screen. It waits until the first-run tour (and any other welcome
// popup) is out of the way, and never shows when the app is already installed or the browser
// can't install it. The same option stays in Profile > Settings.
export function useInstallNudge({ userId, blocked }: { userId: string; blocked: boolean }) {
  const { mode, install } = usePwaInstall();
  const [seen, setSeen] = useState<boolean | null>(null); // null = not read yet
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(key(userId))
      .then((v) => alive && setSeen(v === 'done'))
      // Can't read it: don't risk nagging every visit.
      .catch(() => alive && setSeen(true));
    return () => {
      alive = false;
    };
  }, [userId]);

  const due = seen === false && mode !== null && !blocked;
  useEffect(() => {
    if (!due) {
      setSettled(false);
      return;
    }
    const timer = setTimeout(() => setSettled(true), DELAY_MS);
    return () => clearTimeout(timer);
  }, [due]);

  const dismiss = () => {
    setSeen(true);
    AsyncStorage.setItem(key(userId), 'done').catch(() => {});
  };

  return {
    visible: due && settled,
    mode,
    dismiss,
    add: async () => {
      dismiss();
      if (mode === 'prompt') await install();
    },
  };
}

export function InstallNudgeModal({
  visible,
  mode,
  onAdd,
  onClose,
}: {
  visible: boolean;
  mode: 'prompt' | 'ios' | null;
  onAdd: () => void;
  onClose: () => void;
}) {
  const c = useTheme().colors;
  const t = useT();
  const local = useLocalStyles();
  const Icon = mode === 'ios' ? Share : Download;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={local.overlay}>
        <View style={local.card}>
          <View style={local.iconCircle}>
            <Icon size={28} color={c.onAccent} strokeWidth={2.2} />
          </View>
          <Text style={local.title}>{t('install.nudgeTitle')}</Text>
          <Text style={local.body}>{t('install.nudgeBody')}</Text>
          {mode === 'ios' && <Text style={local.steps}>{t('install.iosSteps')}</Text>}

          <Pressable
            style={local.primary}
            onPress={mode === 'ios' ? onClose : onAdd}
            accessibilityRole="button"
          >
            <Text style={local.primaryText}>
              {mode === 'ios' ? t('install.nudgeGotIt') : t('install.nudgeAdd')}
            </Text>
          </Pressable>
          {mode !== 'ios' && (
            <Pressable style={local.secondary} onPress={onClose} accessibilityRole="button">
              <Text style={local.secondaryText}>{t('install.nudgeLater')}</Text>
            </Pressable>
          )}
          <Text style={local.hint}>{t('install.nudgeHint')}</Text>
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
          maxWidth: 480,
          alignSelf: 'center',
          backgroundColor: c.surface,
          borderRadius: 22,
          padding: 24,
        },
        iconCircle: {
          alignSelf: 'center',
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: c.accent,
          alignItems: 'center',
          justifyContent: 'center',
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
        steps: {
          marginTop: 12,
          fontSize: 14,
          lineHeight: 20,
          color: c.text,
          textAlign: 'center',
          fontWeight: '600',
        },
        primary: {
          marginTop: 18,
          paddingVertical: 14,
          borderRadius: 14,
          alignItems: 'center',
          backgroundColor: c.accent,
        },
        primaryText: { fontSize: 15, fontWeight: '700', color: c.onAccent },
        secondary: { marginTop: 4, paddingVertical: 12, alignItems: 'center' },
        secondaryText: { fontSize: 15, fontWeight: '600', color: c.textSecondary },
        hint: { marginTop: 6, fontSize: 12, color: c.muted, textAlign: 'center' },
      }),
    [c]
  );
}
