import { BadgeCheck } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useTheme } from '../../../lib/app-theme';
import { useT } from '../../../lib/i18n';
import { OTP_LENGTH, cleanCode, formatPhone, phoneErrorMessage, toE164 } from '../../../lib/phone';
import { supabase } from '../../../lib/supabase';
import { useSharedStyles } from '../../styles/shared';

const RESEND_SECONDS = 30;

// The mobile number and its text code, right on the form (no pop-up): type the number, tap
// "Text me a code", type the code. Once confirmed it shows the number with a tick.
export function EmployerPhone({
  verifiedPhone,
  initialPhone,
  // Called with the number just before the code is sent (to save progress and log the texts
  // consent). Return false to stop.
  beforeSend,
  onVerified,
}: {
  // The confirmed number, or null when it still needs confirming.
  verifiedPhone: string | null;
  initialPhone: string;
  beforeSend: (e164: string) => Promise<boolean>;
  onVerified: () => void;
}) {
  const c = useTheme().colors;
  const shared = useSharedStyles();
  const t = useT();
  const local = useLocalStyles();
  const [phone, setPhone] = useState(initialPhone);
  const [changing, setChanging] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const send = async () => {
    const e164 = toE164(phone);
    if (!e164) {
      setError(t('phone.invalid'));
      return;
    }
    setBusy(true);
    setError(null);
    if (!(await beforeSend(e164))) {
      setBusy(false);
      return;
    }
    // Attaching a number to the account sends it a code (type "phone_change").
    const { error: err } = await supabase.auth.updateUser({ phone: e164 });
    setBusy(false);
    if (err) {
      setError(phoneErrorMessage(err.message));
      return;
    }
    setSentTo(e164);
    setCode('');
    setCooldown(RESEND_SECONDS);
  };

  const resend = async () => {
    if (!sentTo || cooldown > 0) return;
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.resend({ type: 'phone_change', phone: sentTo });
    setBusy(false);
    if (err) setError(phoneErrorMessage(err.message));
    else setCooldown(RESEND_SECONDS);
  };

  const verify = async () => {
    if (!sentTo || code.length !== OTP_LENGTH) return;
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.verifyOtp({
      phone: sentTo,
      token: code,
      type: 'phone_change',
    });
    setBusy(false);
    if (err) {
      setError(phoneErrorMessage(err.message));
      return;
    }
    setSentTo(null);
    setChanging(false);
    onVerified();
  };

  if (verifiedPhone && !changing) {
    return (
      <View style={local.verifiedRow}>
        <BadgeCheck size={20} color={c.green} strokeWidth={2.2} />
        <Text style={local.verifiedText}>
          {t('emp.verifiedNumber', { phone: formatPhone(verifiedPhone) })}
        </Text>
        <Pressable onPress={() => setChanging(true)} hitSlop={8} accessibilityRole="button">
          <Text style={local.link}>{t('emp.changeNumber')}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View>
      {!sentTo ? (
        <>
          <TextInput
            style={shared.authInput}
            placeholder={t('emp.phone')}
            placeholderTextColor={c.muted}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            editable={!busy}
          />
          <Text style={local.hint}>{t('emp.phoneHint')}</Text>
          <Pressable
            style={[local.secondary, busy && shared.authButtonDisabled]}
            onPress={send}
            disabled={busy}
            accessibilityRole="button"
          >
            <Text style={local.secondaryText}>{busy ? t('emp.sending') : t('emp.sendCode')}</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={local.hint}>
            {t('phone.enterCode', { length: OTP_LENGTH, phone: formatPhone(sentTo) })}
          </Text>
          <TextInput
            style={[shared.authInput, local.code]}
            placeholder="123456"
            placeholderTextColor={c.muted}
            value={code}
            onChangeText={(v) => setCode(cleanCode(v))}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            editable={!busy}
            onSubmitEditing={verify}
            autoFocus
          />
          <Pressable
            style={[
              local.secondary,
              (busy || code.length !== OTP_LENGTH) && shared.authButtonDisabled,
            ]}
            onPress={verify}
            disabled={busy || code.length !== OTP_LENGTH}
            accessibilityRole="button"
          >
            <Text style={local.secondaryText}>
              {busy ? t('phone.checking') : t('phone.verify')}
            </Text>
          </Pressable>
          <View style={local.linkRow}>
            <Pressable onPress={resend} disabled={busy || cooldown > 0}>
              <Text style={[local.link, cooldown > 0 && local.linkOff]}>
                {cooldown > 0 ? t('phone.resendIn', { seconds: cooldown }) : t('phone.resend')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setSentTo(null);
                setError(null);
              }}
              disabled={busy}
            >
              <Text style={local.link}>{t('phone.change')}</Text>
            </Pressable>
          </View>
        </>
      )}
      {error ? <Text style={local.error}>{error}</Text> : null}
    </View>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        hint: { marginTop: 8, fontSize: 13, lineHeight: 19, color: c.textSecondary },
        secondary: {
          marginTop: 12,
          paddingVertical: 13,
          borderRadius: 14,
          alignItems: 'center',
          borderWidth: 1.5,
          borderColor: c.borderStrong,
          backgroundColor: c.surface,
        },
        secondaryText: { fontSize: 15, fontWeight: '700', color: c.text },
        code: { fontSize: 22, fontWeight: '700', letterSpacing: 6, textAlign: 'center' },
        linkRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
        link: { fontSize: 14, fontWeight: '600', color: c.blue },
        linkOff: { color: c.muted },
        error: { marginTop: 12, fontSize: 14, lineHeight: 20, color: c.danger },
        verifiedRow: {
          marginTop: 8,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingHorizontal: 16,
          paddingVertical: 14,
          borderRadius: 14,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
        },
        verifiedText: { flex: 1, fontSize: 15, fontWeight: '600', color: c.text },
      }),
    [c]
  );
}
