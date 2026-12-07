import { useMemo, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from '../../../lib/app-theme';
import { authRedirectUrl } from '../../../lib/auth-links';
import { getCaptchaToken, isCaptchaError } from '../../../lib/captcha';
import {
  cleanEmail,
  emailChangeOutcome,
  emailChangeProblem,
  isEmail,
  sameEmail,
} from '../../../lib/email-change';
import { useT } from '../../../lib/i18n';
import { supabase } from '../../../lib/supabase';
import { PasswordInput } from '../../components/password-input';
import { useSharedStyles } from '../../styles/shared';

// Profile > Settings > Change email address. Asks for the password first (so a borrowed phone
// can't swap the email), then asks Supabase for the change. Depending on the project's email
// settings the new address is used straight away, or after the link sent to it is tapped.
export function ChangeEmailModal({
  visible,
  currentEmail,
  onClose,
}: {
  visible: boolean;
  currentEmail: string;
  onClose: () => void;
}) {
  const c = useTheme().colors;
  const shared = useSharedStyles();
  const t = useT();
  const local = useLocalStyles();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ kind: 'changed' | 'confirm'; email: string } | null>(null);

  const close = () => {
    if (saving) return;
    setEmail('');
    setPassword('');
    setError(null);
    setDone(null);
    onClose();
  };

  const submit = async () => {
    if (saving) return;
    const next = cleanEmail(email);
    if (!next || !password) return setError(t('email.enterBoth'));
    if (!isEmail(next)) return setError(t('email.invalid'));
    if (sameEmail(next, currentEmail)) return setError(t('email.same'));

    setSaving(true);
    setError(null);

    // 1. Prove it's really them.
    const check = await supabase.auth.signInWithPassword({
      email: currentEmail,
      password,
      options: { captchaToken: await getCaptchaToken() },
    });
    if (check.error) {
      setSaving(false);
      return setError(
        isCaptchaError(check.error.message) ? t('auth.captchaFailed') : t('email.wrongPassword')
      );
    }

    // 2. Ask for the change.
    const { data, error: updateError } = await supabase.auth.updateUser(
      { email: next },
      Platform.OS === 'web' ? { emailRedirectTo: authRedirectUrl() } : {}
    );
    setSaving(false);

    if (updateError) {
      const problem = emailChangeProblem(updateError);
      return setError(
        problem === 'taken'
          ? t('email.taken')
          : problem === 'invalid'
            ? t('email.invalid')
            : problem === 'rateLimit'
              ? t('email.rateLimit')
              : `${t('email.couldNot')}: ${updateError.message}`
      );
    }

    const outcome = emailChangeOutcome(data?.user, next);
    // If the answer is unclear, the safe wording is the "check your inbox" one.
    setDone({ kind: outcome === 'changed' ? 'changed' : 'confirm', email: next });
    setPassword('');
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={local.overlay}>
        <View style={local.card}>
          {done ? (
            <>
              <Text style={local.title}>
                {done.kind === 'changed' ? t('email.doneTitle') : t('email.checkTitle')}
              </Text>
              <Text style={local.body}>
                {done.kind === 'changed'
                  ? t('email.doneBody', { email: done.email })
                  : t('email.checkBody', { email: done.email, old: currentEmail })}
              </Text>
              <Pressable style={local.primary} onPress={close} accessibilityRole="button">
                <Text style={local.primaryText}>{t('email.done')}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={local.title}>{t('email.title')}</Text>
              <Text style={local.body}>{t('email.current', { email: currentEmail })}</Text>

              <Text style={[shared.sectionLabel, { marginTop: 16 }]}>{t('email.new')}</Text>
              <TextInput
                style={[shared.authInput, local.input]}
                value={email}
                onChangeText={(v) => {
                  setEmail(v);
                  setError(null);
                }}
                placeholder="name@example.com"
                placeholderTextColor={c.muted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="emailAddress"
                editable={!saving}
              />

              <Text style={[shared.sectionLabel, { marginTop: 14 }]}>{t('email.password')}</Text>
              <PasswordInput
                style={local.input}
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  setError(null);
                }}
                placeholder={t('email.password')}
                textContentType="password"
                editable={!saving}
                onSubmitEditing={submit}
              />
              <Text style={local.why}>{t('email.why')}</Text>

              {error ? (
                <Text style={local.error} accessibilityLiveRegion="polite">
                  {error}
                </Text>
              ) : null}

              <Pressable
                style={[local.primary, (saving || !email.trim() || !password) && local.disabled]}
                onPress={submit}
                disabled={saving || !email.trim() || !password}
                accessibilityRole="button"
              >
                <Text style={local.primaryText}>
                  {saving ? t('email.saving') : t('email.save')}
                </Text>
              </Pressable>

              <Pressable style={local.cancel} onPress={close} disabled={saving}>
                <Text style={local.cancelText}>{t('common.cancel')}</Text>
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
          borderRadius: 20,
          padding: 22,
        },
        title: { fontSize: 20, fontWeight: '800', color: c.text },
        body: { marginTop: 10, fontSize: 14, lineHeight: 20, color: c.textSecondary },
        input: { marginTop: 8 },
        why: { marginTop: 8, fontSize: 12, lineHeight: 17, color: c.muted },
        error: { marginTop: 12, fontSize: 14, lineHeight: 19, fontWeight: '600', color: c.danger },
        primary: {
          marginTop: 16,
          paddingVertical: 14,
          borderRadius: 14,
          alignItems: 'center',
          backgroundColor: c.accent,
        },
        primaryText: { fontSize: 15, fontWeight: '700', color: c.onAccent },
        disabled: { opacity: 0.4 },
        cancel: { marginTop: 6, paddingVertical: 12, alignItems: 'center' },
        cancelText: { fontSize: 15, fontWeight: '600', color: c.textSecondary },
      }),
    [c]
  );
}
