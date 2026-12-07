import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../lib/app-theme';
import { MAX_INTERESTS_FULL } from '../../../lib/email-verification';
import { useT } from '../../../lib/i18n';
import { badgeLabel } from '../../../lib/verification';
import { supabase } from '../../../lib/supabase';
import { CongratsBadge } from '../../components/congrats-badge';
import { useAnnounceOnce } from '../../hooks/use-announce-once';

type Approved = { id: string; kind: string; detail: string | null };

// A reviewer approved something while you were away: tell them once, with a congratulations.
// (Checked when the app opens and every minute after, like the other notices; what was already
// there before this first ran on a device is not announced.)
export function useCredentialCongrats({
  userId,
  onApproved,
}: {
  userId: string;
  // After one or more approvals, so the app can refresh what it knows about the profile.
  onApproved: () => void;
}) {
  const [items, setItems] = useState<Approved[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [fresh, setFresh] = useState<Approved[] | null>(null);
  const doneRef = useRef<(() => void) | null>(null);
  const onApprovedRef = useRef(onApproved);
  onApprovedRef.current = onApproved;

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const { data, error } = await supabase
        .from('user_verifications')
        .select('kind, detail, verified_at, expires_at')
        .eq('user_id', userId);
      if (!alive || error) return;
      setItems(
        (data ?? [])
          .filter((r: any) => !r.expires_at || new Date(r.expires_at).getTime() > Date.now())
          // A renewed check (same kind, new date) counts as new again.
          .map((r: any) => ({
            id: `${r.kind}:${r.verified_at}`,
            kind: r.kind,
            detail: r.detail ?? null,
          }))
      );
      setLoaded(true);
    };
    load();
    const timer = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [userId]);

  useAnnounceOnce({
    items,
    loaded,
    storageKey: `bulletin.credentials-seen.${userId}`,
    announce: (list, done) => {
      doneRef.current = done;
      setFresh(list);
      onApprovedRef.current();
    },
  });

  return {
    fresh,
    dismiss: () => {
      setFresh(null);
      doneRef.current?.();
      doneRef.current = null;
    },
  };
}

export function CredentialCongratsModal({
  fresh,
  unlocksInterests,
  onClose,
}: {
  fresh: Approved[] | null;
  // Job seekers with no verified email or phone: the approval also raises their interest limit.
  unlocksInterests: boolean;
  onClose: () => void;
}) {
  const t = useT();
  const c = useTheme().colors;
  const local = useMemo(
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
          borderRadius: 20,
          padding: 22,
        },
        title: { fontSize: 20, fontWeight: '800', color: c.text, textAlign: 'center' },
        sub: {
          marginTop: 4,
          fontSize: 16,
          fontWeight: '700',
          color: c.green,
          textAlign: 'center',
        },
        body: {
          marginTop: 10,
          fontSize: 14,
          lineHeight: 20,
          color: c.textSecondary,
          textAlign: 'center',
        },
        primary: {
          marginTop: 16,
          paddingVertical: 14,
          borderRadius: 14,
          alignItems: 'center',
          backgroundColor: c.accent,
        },
        primaryText: { fontSize: 15, fontWeight: '700', color: c.onAccent },
      }),
    [c]
  );

  const labels = (fresh ?? [])
    .map((v) => badgeLabel(v.kind, v.detail))
    .filter((l): l is string => !!l);
  if (!fresh || labels.length === 0) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={local.overlay}>
        <View style={local.card}>
          <CongratsBadge />
          <Text style={local.title}>{t('verifyEmail.congrats')}</Text>
          <Text style={local.sub}>{labels.join(' · ')}</Text>
          <Text style={local.body}>
            {unlocksInterests
              ? t('ver.approvedBodyMore', { max: MAX_INTERESTS_FULL })
              : t('ver.approvedBody')}
          </Text>
          <Pressable style={local.primary} onPress={onClose} accessibilityRole="button">
            <Text style={local.primaryText}>{t('email.done')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
