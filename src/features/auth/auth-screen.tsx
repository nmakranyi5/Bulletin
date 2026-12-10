import { ArrowLeft } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authRedirectUrl } from '../../../lib/auth-links';
import { getCaptchaToken, isCaptchaError } from '../../../lib/captcha';
import {
  phoneSupport,
  contactSupport,
  SUPPORT_EMAIL,
  SUPPORT_PHONE_DISPLAY,
} from '../../../lib/support';
import { useTheme } from '../../../lib/app-theme';
import { looksLikeEmail, signInWithIdentifier } from '../../../lib/login';
import { supabase } from '../../../lib/supabase';
import { useSharedStyles } from '../../styles/shared';
import { useT } from '../../../lib/i18n';
import { PasswordInput } from '../../components/password-input';
import { LanguageToggle } from '../../components/language-toggle';
import { LegalAgree } from '../legal/legal-links';
import { ForgotPasswordScreen } from './forgot-password-screen';

export function AuthScreen({
  setRecovering,
  initialMode = 'signIn',
  initialRole = 'seeker',
  onBack,
  upgradeGuest = false,
}: {
  setRecovering: (value: boolean) => void;
  initialMode?: 'signIn' | 'signUp';
  initialRole?: 'seeker' | 'recruiter';
  // Shown as a back arrow (used when arriving from the welcome screen).
  onBack?: () => void;
  // The person is trying the app as a guest: sign-up turns that guest into the account, so
  // nothing they did is lost.
  upgradeGuest?: boolean;
}) {
  const t = useT();
  const c = useTheme().colors;
  const shared = useSharedStyles();
  const local = useLocalStyles();
  const [showForgot, setShowForgot] = useState(false);
  const [mode, setMode] = useState<'signIn' | 'signUp'>(initialMode);
  const [role, setRole] = useState<'seeker' | 'recruiter'>(initialRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert(
        t('common.missingInfo'),
        mode === 'signIn' ? t('auth.enterBothLogin') : t('auth.enterBoth')
      );
      return;
    }

    // Signing in accepts an email or a username.
    if (mode === 'signIn') {
      setLoading(true);
      const problem = await signInWithIdentifier(email, password);
      setLoading(false);
      if (problem) {
        Alert.alert(
          t('common.error'),
          problem === 'invalid'
            ? t('auth.badLogin')
            : problem === 'rateLimit'
              ? t('auth.loginRateLimit')
              : problem === 'unavailable'
                ? t('auth.usernameUnavailable')
                : problem === 'captcha'
                  ? t('auth.captchaFailed')
                  : problem.message
        );
      }
      return;
    }

    setLoading(true);

    // Bot check (does nothing until CAPTCHA is switched on). Only sign-up needs one here.
    const captchaToken = upgradeGuest ? undefined : await getCaptchaToken();

    const redirect = Platform.OS === 'web' ? { emailRedirectTo: authRedirectUrl() } : {};

    const { data, error } =
      mode === 'signUp' && upgradeGuest
        ? // A guest becomes this account (same user, so nothing they did is lost).
          await supabase.auth.updateUser(
            { email: email.trim(), password, data: { role } },
            redirect
          )
        : mode === 'signUp'
          ? await supabase.auth.signUp({
              email: email.trim(),
              password,
              options: {
                captchaToken,
                data: { role },
                // Web: the confirmation link comes back to the site you signed up on.
                ...redirect,
              },
            })
          : { data: null, error: null };

    setLoading(false);

    if (error) {
      Alert.alert(
        t('common.error'),
        isCaptchaError(error.message) ? t('auth.captchaFailed') : error.message
      );
      return;
    }

    // Only ask them to check their email when the project really requires confirmation:
    // a new sign-up has no session yet, and a guest's email change is held as "new_email".
    // With confirmation switched off in Supabase they are simply signed in, so say nothing.
    const user = (data as any)?.user;
    const needsConfirmation =
      mode === 'signUp' && (upgradeGuest ? !!user?.new_email : !(data as any)?.session && !!user);
    if (needsConfirmation) {
      Alert.alert(t('auth.checkEmailTitle'), t('auth.checkEmailBody'));
    }
  };

  if (showForgot) {
    return (
      <ForgotPasswordScreen
        initialEmail={looksLikeEmail(email) ? email : ''}
        setRecovering={setRecovering}
        onBack={() => setShowForgot(false)}
      />
    );
  }

  return (
    <SafeAreaView style={shared.authContainer}>
      <KeyboardAvoidingView
        style={shared.authColumn}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={shared.authScroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {onBack && (
            <Pressable
              style={local.backRow}
              onPress={onBack}
              accessibilityRole="button"
              hitSlop={10}
            >
              <ArrowLeft size={18} color={c.textSecondary} strokeWidth={2.4} />
              <Text style={[shared.subtitle, local.backText]}>{t('common.back')}</Text>
            </Pressable>
          )}
          <Text style={shared.logo}>bulletin.</Text>
          <Text style={shared.subtitle}>
            {mode === 'signIn' ? t('auth.welcomeBack') : t('auth.createAccount')}
          </Text>

          <View style={[shared.subTabBar, local.authModeToggle]}>
            <Pressable
              style={[shared.subTabItem, mode === 'signIn' && shared.subTabItemActive]}
              onPress={() => setMode('signIn')}
            >
              <Text style={[shared.subTabText, mode === 'signIn' && shared.subTabTextActive]}>
                {t('auth.logIn')}
              </Text>
            </Pressable>

            <Pressable
              style={[shared.subTabItem, mode === 'signUp' && shared.subTabItemActive]}
              onPress={() => setMode('signUp')}
            >
              <Text style={[shared.subTabText, mode === 'signUp' && shared.subTabTextActive]}>
                {t('auth.signUp')}
              </Text>
            </Pressable>
          </View>

          {mode === 'signUp' && (
            <View style={[shared.subTabBar, local.authModeToggle]}>
              {(['seeker', 'recruiter'] as const).map((r) => (
                <Pressable
                  key={r}
                  style={[shared.subTabItem, role === r && shared.subTabItemActive]}
                  onPress={() => setRole(r)}
                >
                  <Text style={[shared.subTabText, role === r && shared.subTabTextActive]}>
                    {r === 'seeker' ? t('auth.imSeeker') : t('auth.imRecruiter')}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          {mode === 'signUp' && role === 'recruiter' && (
            <Text style={[shared.chipHint, local.employerNote]}>{t('auth.employerNote')}</Text>
          )}

          <TextInput
            style={shared.authInput}
            placeholder={mode === 'signIn' ? t('auth.emailOrUsername') : t('auth.email')}
            placeholderTextColor={c.muted}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType={mode === 'signIn' ? 'default' : 'email-address'}
            textContentType={mode === 'signIn' ? 'username' : 'emailAddress'}
            autoComplete={mode === 'signIn' ? 'username' : 'email'}
          />

          <PasswordInput
            placeholder={t('auth.password')}
            value={password}
            onChangeText={setPassword}
            textContentType={mode === 'signIn' ? 'password' : 'newPassword'}
            autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
            onSubmitEditing={handleSubmit}
          />

          <Pressable
            style={[shared.authButton, loading && shared.authButtonDisabled]}
            onPress={handleSubmit}
            disabled={loading}
          >
            <Text style={shared.authButtonText}>
              {loading
                ? t('common.pleaseWait')
                : mode === 'signIn'
                  ? t('auth.logIn')
                  : t('auth.signUp')}
            </Text>
          </Pressable>

          {mode === 'signUp' && <LegalAgree />}

          {mode === 'signIn' && (
            <Pressable
              style={{ marginTop: 14, alignItems: 'center' }}
              onPress={() => setShowForgot(true)}
              disabled={loading}
            >
              <Text style={shared.subtitle}>{t('auth.forgot')}</Text>
            </Pressable>
          )}

          <Pressable
            style={local.helpRow}
            onPress={contactSupport}
            accessibilityRole="link"
            hitSlop={8}
          >
            <Text style={[shared.subtitle, local.helpText]}>
              {t('support.needHelp')} <Text style={local.helpLink}>{SUPPORT_EMAIL}</Text>
            </Text>
          </Pressable>
          <Pressable
            style={local.helpRowNext}
            onPress={phoneSupport}
            accessibilityRole="link"
            hitSlop={8}
          >
            <Text style={[shared.subtitle, local.helpText]}>
              {t('support.orCall')} <Text style={local.helpLink}>{SUPPORT_PHONE_DISPLAY}</Text>
            </Text>
          </Pressable>

          <View style={local.languageRow}>
            <LanguageToggle />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        backRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          alignSelf: 'flex-start',
          marginBottom: 18,
        },

        backText: {
          marginTop: 0,
          fontWeight: '600',
        },

        helpRow: {
          alignItems: 'center',
          marginTop: 18,
        },
        helpRowNext: {
          alignItems: 'center',
          marginTop: 4,
        },

        helpText: {
          marginTop: 0,
          textAlign: 'center',
        },

        helpLink: {
          color: c.text,
          fontWeight: '600',
        },

        languageRow: {
          flexDirection: 'row',
          justifyContent: 'center',
          marginTop: 12,
        },

        languageText: {
          marginTop: 0,
          fontWeight: '600',
        },

        languageTextActive: {
          color: c.text,
          textDecorationLine: 'underline',
        },

        employerNote: {
          marginTop: 10,
        },

        authModeToggle: {
          marginHorizontal: 0,
          marginTop: 20,
          marginBottom: 4,
        },
      }),
    [c]
  );
}
