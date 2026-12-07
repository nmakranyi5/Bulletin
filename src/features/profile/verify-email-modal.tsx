import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from '../../../lib/app-theme';
import {
  cleanCode,
  confirmEmailCode,
  EMAIL_CODE_LENGTH,
  MAX_INTERESTS_FULL,
  MAX_INTERESTS_UNVERIFIED,
  requestEmailCode,
} from '../../../lib/email-verification';
import { useT } from '../../../lib/i18n';
import { CongratsBadge } from '../../components/congrats-badge';
import { useSharedStyles } from '../../styles/shared';

const RESEND_SECONDS = 60;

// Profile > Verify your email. Optional: we email a 6-digit code to the address on the account,
// they type it in, and their card gets an "Email verified" badge (and the full set of interests).
export function VerifyEmailModal({
  visible,
  email,
  // Whether verifying would lift the interest limit (job seekers who haven't verified yet).
  unlocksInterests,
  onClose,
  onVerified,
}: {
  visible: boolean;
  email: string;
  unlocksInterests: boolean;
  onClose: () => void;
  onVerified: () => void;
}) {
  const c = useTheme().colors;
  const shared = useSharedStyles();
  const t = useT();
  const local = useLocalStyles();
  const [step, setStep] = useState<'intro' | 'code' | 'done'>('intro');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);

  // Start fresh each time it opens.
  useEffect(() => {
    if (visible) {
      setStep('intro');
      setCode('');
      setError(null);
      setBusy(false);
      setWait(0);
    }
  }, [visible]);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const close = () => {
    if (busy) return;
    onClose();
  };

  const send = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const problem = await requestEmailCode();
    setBusy(false);
    if (problem) return setError(problem);
    setCode('');
    setStep('code');
    setWait(RESEND_SECONDS);
  };

  const check = async () => {
    if (busy || code.length !== EMAIL_CODE_LENGTH) return;
    setBusy(true);
    setError(null);
    const result = await confirmEmailCode(code);
    setBusy(false);

    if (typeof result === 'object') return setError(result.error);
    if (result === 'ok') {
      setStep('done');
      onVerified();
      return;
    }
    // The code is gone (used up, expired or never sent): they need a new one.
    setError(
      result === 'wrong'
        ? t('verifyEmail.wrong')
        : result === 'locked'
          ? t('verifyEmail.locked')
          : t('verifyEmail.expired')
    );
    if (result !== 'wrong') {
      setCode('');
      setWait(0);
    }
  };

  const canResend = wait <= 0 && !busy;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={local.overlay}>
        <View style={local.card}>
          {step === 'done' ? (
            <>
              <CongratsBadge />
              <Text style={[local.title, local.centered]}>{t('verifyEmail.congrats')}</Text>
              <Text style={[local.congratsSub, local.centered]}>{t('verifyEmail.doneTitle')}</Text>
              <Text style={[local.body, local.centered]}>
                {unlocksInterests
                  ? t('verifyEmail.doneBodyMore', { max: MAX_INTERESTS_FULL })
                  : t('verifyEmail.doneBody')}
              </Text>
              <Pressable style={local.primary} onPress={onClose} accessibilityRole="button">
                <Text style={local.primaryText}>{t('email.done')}</Text>
              </Pressable>
            </>
          ) : step === 'code' ? (
            <>
              <Text style={local.title}>{t('verifyEmail.codeTitle')}</Text>
              <Text style={local.body}>
                {t('verifyEmail.codeBody', { email, length: EMAIL_CODE_LENGTH })}
              </Text>
              <TextInput
                style={[shared.authInput, local.codeInput]}
                value={code}
                onChangeText={(v) => {
                  setCode(cleanCode(v));
                  setError(null);
                }}
                placeholder="000000"
                placeholderTextColor={c.muted}
                keyboardType="number-pad"
                inputMode="numeric"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                maxLength={EMAIL_CODE_LENGTH + 2}
                editable={!busy}
                autoFocus
                onSubmitEditing={check}
                accessibilityLabel={t('verifyEmail.codeLabel')}
              />
              {error ? (
                <Text style={local.error} accessibilityLiveRegion="polite">
                  {error}
                </Text>
              ) : null}
              <Pressable
                style={[
                  local.primary,
                  (busy || code.length !== EMAIL_CODE_LENGTH) && local.disabled,
                ]}
                onPress={check}
                disabled={busy || code.length !== EMAIL_CODE_LENGTH}
                accessibilityRole="button"
              >
                <Text style={local.primaryText}>
                  {busy ? t('phone.checking') : t('phone.verify')}
                </Text>
              </Pressable>
              <Pressable
                style={local.secondary}
                onPress={send}
                disabled={!canResend}
                accessibilityRole="button"
              >
                <Text style={[local.secondaryText, !canResend && local.disabled]}>
                  {wait > 0 ? t('phone.resendIn', { seconds: wait }) : t('phone.resend')}
                </Text>
              </Pressable>
              <Text style={local.hint}>{t('verifyEmail.spam')}</Text>
              <Pressable
                style={local.cancel}
                onPress={close}
                disabled={busy}
                accessibilityRole="button"
              >
                <Text style={local.cancelText}>{t('common.cancel')}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={local.title}>{t('verifyEmail.title')}</Text>
              <Text style={local.body}>{t('verifyEmail.intro', { email })}</Text>
              <View style={local.perks}>
                <Text style={local.perk}>{`•  ${t('verifyEmail.perkBadge')}`}</Text>
                {unlocksInterests ? (
                  <Text style={local.perk}>
                    {`•  ${t('verifyEmail.perkInterests', {
                      max: MAX_INTERESTS_FULL,
                      low: MAX_INTERESTS_UNVERIFIED,
                    })}`}
                  </Text>
                ) : null}
              </View>
              <Text style={local.hint}>{t('verifyEmail.private')}</Text>
              {error ? (
                <Text style={local.error} accessibilityLiveRegion="polite">
                  {error}
                </Text>
              ) : null}
              <Pressable
                style={[local.primary, busy && local.disabled]}
                onPress={send}
                disabled={busy}
                accessibilityRole="button"
              >
                <Text style={local.primaryText}>
                  {busy ? t('verifyEmail.sending') : t('phone.sendCode')}
                </Text>
              </Pressable>
              <Pressable
                style={local.cancel}
                onPress={close}
                disabled={busy}
                accessibilityRole="button"
              >
                <Text style={local.cancelText}>{t('verifyEmail.notNow')}</Text>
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
        centered: { textAlign: 'center' },
        congratsSub: { marginTop: 4, fontSize: 16, fontWeight: '700', color: c.green },
        body: { marginTop: 10, fontSize: 14, lineHeight: 20, color: c.textSecondary },
        perks: { marginTop: 12, gap: 6 },
        perk: { fontSize: 14, lineHeight: 20, color: c.text },
        hint: { marginTop: 12, fontSize: 12, lineHeight: 17, color: c.muted },
        codeInput: {
          marginTop: 14,
          textAlign: 'center',
          fontSize: 24,
          fontWeight: '800',
          letterSpacing: 8,
        },
        error: { marginTop: 12, fontSize: 14, lineHeight: 19, fontWeight: '600', color: c.danger },
        primary: {
          marginTop: 16,
          paddingVertical: 14,
          borderRadius: 14,
          alignItems: 'center',
          backgroundColor: c.accent,
        },
        primaryText: { fontSize: 15, fontWeight: '700', color: c.onAccent },
        secondary: { marginTop: 8, paddingVertical: 10, alignItems: 'center' },
        secondaryText: { fontSize: 14, fontWeight: '700', color: c.text },
        disabled: { opacity: 0.4 },
        cancel: { marginTop: 4, paddingVertical: 12, alignItems: 'center' },
        cancelText: { fontSize: 15, fontWeight: '600', color: c.textSecondary },
      }),
    [c]
  );
}
