import { Flag, ShieldBan } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../../lib/app-theme';
import { useT } from '../../../lib/i18n';
import { ReasonModal } from '../../components/reason-modal';
import { REPORT_REASONS, ReportReason, SafetyTarget, blockUser, reportUser } from './safety';

// The "Report or block" flow, opened from a chat, a card or a profile. Mount it once with the
// person to act on; `onDone` runs after either action so the lists can refresh (they no longer
// show that person).
export function SafetyHost({
  target,
  onClose,
  onDone,
}: {
  target: SafetyTarget | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useT();
  const c = useTheme().colors;
  const local = useLocalStyles();
  const [reporting, setReporting] = useState(false);
  // Kept while the report form is open, after the sheet itself has closed.
  const [held, setHeld] = useState<SafetyTarget | null>(null);
  const person = target ?? held;
  const name = person?.name || t('safety.someone');

  const close = () => {
    setReporting(false);
    setHeld(null);
    onClose();
  };

  const confirmBlock = () => {
    if (!person) return;
    const who = person;
    Alert.alert(t('safety.blockTitle', { name }), t('safety.blockBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('safety.blockConfirm'),
        style: 'destructive',
        onPress: async () => {
          const error = await blockUser(who.userId);
          close();
          if (error) {
            Alert.alert(t('common.error'), error);
            return;
          }
          onDone();
          Alert.alert(t('safety.blockedTitle'), t('safety.blockedBody', { name }));
        },
      },
    ]);
  };

  return (
    <>
      <Modal
        visible={!!target && !reporting}
        transparent
        animationType="fade"
        onRequestClose={close}
      >
        <Pressable style={local.overlay} onPress={close}>
          <Pressable style={local.sheet} onPress={() => {}}>
            <Text style={local.title} numberOfLines={1}>
              {name}
            </Text>

            <Pressable
              style={local.row}
              onPress={() => {
                setHeld(target);
                setReporting(true);
              }}
              accessibilityRole="button"
            >
              <Flag size={20} color={c.danger} strokeWidth={2.2} />
              <View style={local.rowText}>
                <Text style={local.rowTitle}>{t('safety.report', { name })}</Text>
                <Text style={local.rowHint}>{t('safety.reportHint')}</Text>
              </View>
            </Pressable>

            <Pressable style={local.row} onPress={confirmBlock} accessibilityRole="button">
              <ShieldBan size={20} color={c.danger} strokeWidth={2.2} />
              <View style={local.rowText}>
                <Text style={local.rowTitle}>{t('safety.block', { name })}</Text>
                <Text style={local.rowHint}>{t('safety.blockHint')}</Text>
              </View>
            </Pressable>

            <Pressable style={local.cancel} onPress={close} accessibilityRole="button">
              <Text style={local.cancelText}>{t('common.cancel')}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <ReasonModal<ReportReason>
        visible={reporting}
        title={t('safety.reportTitle', { name })}
        subtitle={t('safety.reportSubtitle', { name })}
        options={REPORT_REASONS.map((key) => ({ key, label: t(`safety.reason.${key}`) }))}
        submitLabel={t('safety.reportSubmit')}
        onCancel={close}
        onSubmit={async (reason, note) => {
          if (!person) return false;
          const error = await reportUser(person, reason, note);
          if (error) {
            Alert.alert(t('common.error'), error);
            return false;
          }
          close();
          onDone();
          Alert.alert(t('safety.reportedTitle'), t('safety.reportedBody', { name }));
          return true;
        }}
      />
    </>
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
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 20,
        },
        sheet: {
          width: '100%',
          maxWidth: 400,
          backgroundColor: c.surface,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: c.border,
          padding: 18,
        },
        title: {
          fontSize: 18,
          fontWeight: '800',
          letterSpacing: -0.3,
          color: c.text,
          marginBottom: 8,
          paddingHorizontal: 4,
        },
        row: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
          paddingVertical: 14,
          paddingHorizontal: 4,
          borderTopWidth: 1,
          borderTopColor: c.border,
        },
        rowText: { flex: 1 },
        rowTitle: { fontSize: 16, fontWeight: '700', color: c.text },
        rowHint: { marginTop: 2, fontSize: 13, lineHeight: 18, color: c.textSecondary },
        cancel: {
          marginTop: 8,
          paddingVertical: 14,
          alignItems: 'center',
          borderRadius: 14,
          borderWidth: 1,
          borderColor: c.border,
        },
        cancelText: { fontSize: 15, fontWeight: '700', color: c.text },
      }),
    [c]
  );
}
