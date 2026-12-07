import AsyncStorage from '@react-native-async-storage/async-storage';
import { BriefcaseBusiness, Handshake, PartyPopper } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../lib/app-theme';
import { useT } from '../../../lib/i18n';
import { supabase } from '../../../lib/supabase';

const key = (userId: string) => `bulletin.employer-welcome.${userId}`;

// Remembers (on this device) that the person was waiting to be approved, so the welcome shows
// when they get in. Called while the waiting / application screens are up.
export async function markWaitingForApproval(userId: string) {
  try {
    if ((await AsyncStorage.getItem(key(userId))) === null) {
      await AsyncStorage.setItem(key(userId), 'waiting');
    }
  } catch {
    // Storage unavailable: the other check below (the decision date) still covers most cases.
  }
}

const FRESH_DAYS = 14;

// Tells a newly approved employer, once, that they can post jobs, with a quick walk-through.
// Shows when this device saw them waiting for approval, or (another phone) when the decision
// was made in the last two weeks. Employers who were never through approval never see it.
export function useEmployerWelcome({
  userId,
  isRecruiter,
  // Hold it back while something else (the first-run tour) is on screen.
  blocked,
}: {
  userId: string;
  isRecruiter: boolean;
  blocked: boolean;
}) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!isRecruiter) return;
    let alive = true;
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(key(userId));
        if (stored === 'done') return;
        let due = stored === 'waiting';
        if (!due) {
          const { data } = await supabase
            .from('employer_applications')
            .select('decision, decided_at')
            .eq('user_id', userId)
            .maybeSingle();
          due =
            data?.decision === 'approved' &&
            !!data.decided_at &&
            Date.now() - new Date(data.decided_at).getTime() < FRESH_DAYS * 86_400_000;
        }
        if (alive && due) setShow(true);
      } catch {
        // Not worth bothering anyone over.
      }
    })();
    return () => {
      alive = false;
    };
  }, [userId, isRecruiter]);

  return {
    visible: show && !blocked,
    dismiss: () => {
      setShow(false);
      AsyncStorage.setItem(key(userId), 'done').catch(() => {});
    },
  };
}

const STEPS = [
  { icon: PartyPopper, n: 'approved' },
  { icon: BriefcaseBusiness, n: 'post' },
  { icon: Handshake, n: 'find' },
] as const;

export function EmployerWelcomeModal({
  visible,
  onClose,
  onPostJob,
}: {
  visible: boolean;
  onClose: () => void;
  // Opens the job list so they can add their first one.
  onPostJob: () => void;
}) {
  const c = useTheme().colors;
  const t = useT();
  const [step, setStep] = useState(0);
  const local = useLocalStyles();

  useEffect(() => {
    if (visible) setStep(0);
  }, [visible]);

  const last = step === STEPS.length - 1;
  const { icon: Icon, n } = STEPS[step];
  const points = [1, 2, 3].map((i) => t(`welcomeEmp.${n}.p${i}` as any)).filter(Boolean);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={local.overlay}>
        <View style={local.card}>
          <View style={local.iconCircle}>
            <Icon size={30} color={c.onAccent} strokeWidth={2.2} />
          </View>
          <Text style={local.title}>{t(`welcomeEmp.${n}.title` as any)}</Text>
          <Text style={local.body}>{t(`welcomeEmp.${n}.body` as any)}</Text>
          <View style={local.points}>
            {points.map((p, i) => (
              <Text key={i} style={local.point}>{`•  ${p}`}</Text>
            ))}
          </View>

          <View style={local.dots} accessible={false}>
            {STEPS.map((_, i) => (
              <View key={i} style={[local.dot, i === step && local.dotActive]} />
            ))}
          </View>

          {last ? (
            <>
              <Pressable
                style={local.primary}
                onPress={() => {
                  onClose();
                  onPostJob();
                }}
                accessibilityRole="button"
              >
                <Text style={local.primaryText}>{t('welcomeEmp.postJob')}</Text>
              </Pressable>
              <Pressable style={local.secondary} onPress={onClose} accessibilityRole="button">
                <Text style={local.secondaryText}>{t('welcomeEmp.later')}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Pressable
                style={local.primary}
                onPress={() => setStep((s) => s + 1)}
                accessibilityRole="button"
              >
                <Text style={local.primaryText}>{t('common.next')}</Text>
              </Pressable>
              <Pressable style={local.secondary} onPress={onClose} accessibilityRole="button">
                <Text style={local.secondaryText}>{t('welcomeEmp.skip')}</Text>
              </Pressable>
            </>
          )}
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
        points: { marginTop: 14, gap: 8 },
        point: { fontSize: 14, lineHeight: 20, color: c.text },
        dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 18 },
        dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: c.border },
        dotActive: { backgroundColor: c.accent, width: 18 },
        primary: {
          marginTop: 16,
          paddingVertical: 14,
          borderRadius: 14,
          alignItems: 'center',
          backgroundColor: c.accent,
        },
        primaryText: { fontSize: 15, fontWeight: '700', color: c.onAccent },
        secondary: { marginTop: 4, paddingVertical: 12, alignItems: 'center' },
        secondaryText: { fontSize: 15, fontWeight: '600', color: c.textSecondary },
      }),
    [c]
  );
}
