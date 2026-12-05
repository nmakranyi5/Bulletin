import { Check } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useTheme } from '../../../lib/app-theme';
import { useT } from '../../../lib/i18n';
import { supabase } from '../../../lib/supabase';
import { useSharedStyles } from '../../styles/shared';

const KINDS = ['idea', 'problem', 'other'] as const;
type Kind = (typeof KINDS)[number];
const MAX = 2000;

// A short form that emails the team (and keeps a copy in the database).
export function FeedbackModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useT();
  const c = useTheme().colors;
  const shared = useSharedStyles();
  const local = useLocalStyles();
  const [kind, setKind] = useState<Kind>('idea');
  const [message, setMessage] = useState('');
  const [contactOk, setContactOk] = useState(true);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (visible) {
      setKind('idea');
      setMessage('');
      setContactOk(true);
      setSending(false);
    }
  }, [visible]);

  const send = async () => {
    if (sending) return;
    if (!message.trim()) {
      Alert.alert(t('feedback.couldNotSend'), t('feedback.needMessage'));
      return;
    }
    setSending(true);
    const { error } = await supabase.rpc('send_feedback', {
      p_kind: kind,
      p_message: message.trim(),
      p_contact_ok: contactOk,
    });
    setSending(false);
    if (error) {
      Alert.alert(t('feedback.couldNotSend'), error.message);
      return;
    }
    onClose();
    Alert.alert(t('feedback.thanksTitle'), t('feedback.thanksBody'));
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={local.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={local.card}>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Text accessibilityRole="header" style={local.title}>
              {t('feedback.title')}
            </Text>
            <Text style={local.subtitle}>{t('feedback.subtitle')}</Text>

            <View style={local.kinds}>
              {KINDS.map((k) => (
                <Pressable
                  key={k}
                  style={[local.kind, kind === k && local.kindOn]}
                  onPress={() => setKind(k)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: kind === k }}
                >
                  <Text style={[local.kindText, kind === k && local.kindTextOn]}>
                    {t(`feedback.kind.${k}`)}
                  </Text>
                </Pressable>
              ))}
            </View>

            <TextInput
              style={[shared.authInput, local.input]}
              value={message}
              onChangeText={(v) => setMessage(v.slice(0, MAX))}
              placeholder={t('feedback.placeholder')}
              placeholderTextColor={c.muted}
              multiline
              maxLength={MAX}
              editable={!sending}
            />
            <Text style={local.counter}>
              {message.length}/{MAX}
            </Text>

            <Pressable
              style={local.contactRow}
              onPress={() => setContactOk((v) => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: contactOk }}
            >
              <View style={[local.box, contactOk && local.boxOn]}>
                {contactOk && <Check size={14} color={c.onAccent} strokeWidth={3} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={local.contactText}>{t('feedback.contact')}</Text>
                <Text style={local.contactHint}>{t('feedback.contactHint')}</Text>
              </View>
            </Pressable>

            <Pressable
              style={[local.send, (sending || !message.trim()) && local.sendOff]}
              onPress={send}
              disabled={sending}
              accessibilityRole="button"
            >
              <Text style={local.sendText}>
                {sending ? t('feedback.sending') : t('feedback.send')}
              </Text>
            </Pressable>
            <Pressable style={local.cancel} onPress={onClose} accessibilityRole="button">
              <Text style={local.cancelText}>{t('common.cancel')}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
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
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 20,
          paddingVertical: 32,
        },
        card: {
          width: '100%',
          maxWidth: 440,
          maxHeight: '100%',
          backgroundColor: c.surface,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: c.border,
          padding: 20,
        },
        title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5, color: c.text },
        subtitle: { marginTop: 6, fontSize: 15, lineHeight: 21, color: c.textSecondary },
        kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
        kind: {
          paddingHorizontal: 14,
          paddingVertical: 9,
          borderRadius: 20,
          borderWidth: 1.5,
          borderColor: c.borderStrong,
        },
        kindOn: { backgroundColor: c.accent, borderColor: c.accent },
        kindText: { fontSize: 14, fontWeight: '700', color: c.text },
        kindTextOn: { color: c.onAccent },
        input: { marginTop: 14, minHeight: 130, textAlignVertical: 'top' },
        counter: { marginTop: 4, textAlign: 'right', fontSize: 12, color: c.muted },
        contactRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
        box: {
          width: 24,
          height: 24,
          borderRadius: 7,
          borderWidth: 1.5,
          borderColor: c.borderStrong,
          alignItems: 'center',
          justifyContent: 'center',
        },
        boxOn: { backgroundColor: c.accent, borderColor: c.accent },
        contactText: { fontSize: 15, fontWeight: '700', color: c.text },
        contactHint: { marginTop: 1, fontSize: 13, color: c.textSecondary },
        send: {
          marginTop: 18,
          paddingVertical: 15,
          borderRadius: 14,
          alignItems: 'center',
          backgroundColor: c.accent,
        },
        sendOff: { opacity: 0.45 },
        sendText: { fontSize: 16, fontWeight: '800', color: c.onAccent },
        cancel: { marginTop: 8, paddingVertical: 12, alignItems: 'center' },
        cancelText: { fontSize: 15, fontWeight: '700', color: c.textSecondary },
      }),
    [c]
  );
}
