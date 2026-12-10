import { Check, Circle } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../../../lib/app-theme';
import {
  EmployerApplication,
  checklist,
  formatExpiry,
  hasInsurance,
  isFutureDate,
} from '../../../lib/employer';
import { useT } from '../../../lib/i18n';
import {
  phoneSupport,
  contactSupport,
  SUPPORT_EMAIL,
  SUPPORT_PHONE_DISPLAY,
} from '../../../lib/support';
import { LanguageToggle } from '../../components/language-toggle';
import { useSharedStyles } from '../../styles/shared';
import { EmployerProfile } from './use-employer-application';

// What an employer sees once they have applied (and until they are approved): where things
// stand, what is done and what is missing, and the note from the reviewer if there is one.
export function PendingScreen({
  app,
  profile,
  onRefresh,
  onEdit,
  onLookAround,
  onSignOut,
}: {
  app: EmployerApplication;
  profile: EmployerProfile;
  onRefresh: () => Promise<void>;
  onEdit: () => void;
  onLookAround: () => void;
  onSignOut: () => void;
}) {
  const c = useTheme().colors;
  const shared = useSharedStyles();
  const t = useT();
  const local = useLocalStyles();
  const [refreshing, setRefreshing] = useState(false);

  const status = profile.employer_status === 'approved' ? 'pending' : profile.employer_status;
  const items = checklist(app, !!profile.name?.trim() && !!profile.company_name?.trim());
  const insuranceDone = hasInsurance(app);
  const expired =
    app.insurance_paths.length > 0 &&
    !!app.insurance_expires &&
    !isFutureDate(app.insurance_expires);

  const detail = (key: 'account' | 'business' | 'insurance', done: boolean): string => {
    if (key === 'account') {
      if (!done) return t('emp.check.missing');
      return profile.phone_verified_at
        ? t('emp.check.accountDonePhone')
        : t('emp.check.accountDone');
    }
    if (key === 'business') {
      if (!done) return t('emp.check.missing');
      return app.no_license
        ? t('emp.check.businessManual')
        : t('emp.check.businessDone', { license: app.license_number ?? '', zip: app.zip ?? '' });
    }
    if (done) {
      return app.insurance_expires
        ? t('emp.check.insuranceDone', { date: formatExpiry(app.insurance_expires) })
        : t('emp.check.insuranceDone', { date: '' });
    }
    return expired ? t('emp.check.insuranceExpired') : t('emp.check.insuranceMissing');
  };

  const title =
    status === 'needs_info'
      ? t('emp.needsInfo.title')
      : status === 'rejected'
        ? t('emp.rejected.title')
        : t('emp.pending.title');
  const subtitle =
    status === 'needs_info'
      ? t('emp.needsInfo.sub')
      : status === 'rejected'
        ? t('emp.rejected.sub')
        : t('emp.pending.sub');
  const statusLabel =
    status === 'pending' && !insuranceDone ? t('emp.status.waiting') : t(`emp.status.${status}`);
  const pillColor = status === 'rejected' ? c.danger : status === 'needs_info' ? c.amber : c.blue;

  const refresh = async () => {
    setRefreshing(true);
    await onRefresh();
    setRefreshing(false);
  };

  const needsResubmit = status === 'needs_info' || status === 'rejected';

  return (
    <SafeAreaView style={shared.authContainer}>
      <ScrollView
        contentContainerStyle={[shared.authScroll, local.scroll]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      >
        <Text style={shared.logo}>bulletin.</Text>
        <Text style={local.title}>{title}</Text>
        <Text style={local.subtitle}>{subtitle}</Text>

        <View style={local.statusRow}>
          <Text style={local.statusLabel}>{t('emp.status')}</Text>
          <View style={[local.pill, { borderColor: pillColor }]}>
            <View style={[local.dot, { backgroundColor: pillColor }]} />
            <Text style={[local.pillText, { color: pillColor }]}>{statusLabel}</Text>
          </View>
        </View>

        {needsResubmit && !!app.review_note && (
          <View style={local.note}>
            <Text style={local.noteLabel}>{t('emp.note')}</Text>
            <Text style={local.noteText}>{app.review_note}</Text>
          </View>
        )}

        <View style={local.card}>
          {items.map((item, i) => (
            <View key={item.key} style={[local.row, i > 0 && local.rowBorder]}>
              <View style={[local.mark, item.done && local.markDone]}>
                {item.done ? (
                  <Check size={14} color={c.onAccent} strokeWidth={3} />
                ) : (
                  <Circle size={12} color={c.muted} strokeWidth={2.4} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={local.rowTitle}>{t(`emp.check.${item.key}`)}</Text>
                <Text style={[local.rowDetail, !item.done && local.rowDetailMissing]}>
                  {detail(item.key, item.done)}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {needsResubmit ? (
          <Pressable style={shared.authButton} onPress={onEdit} accessibilityRole="button">
            <Text style={shared.authButtonText}>{t('emp.updateResubmit')}</Text>
          </Pressable>
        ) : (
          <>
            {!insuranceDone && (
              <Pressable style={shared.authButton} onPress={onEdit} accessibilityRole="button">
                <Text style={shared.authButtonText}>{t('emp.addInsurance')}</Text>
              </Pressable>
            )}
            <Pressable
              style={insuranceDone ? shared.authButton : local.secondary}
              onPress={onLookAround}
              accessibilityRole="button"
            >
              <Text style={insuranceDone ? shared.authButtonText : local.secondaryText}>
                {t('emp.lookAround')}
              </Text>
            </Pressable>
            <Text style={local.hint}>{t('emp.whileWaiting')}</Text>
            <Pressable style={local.textLink} onPress={onEdit} accessibilityRole="button">
              <Text style={local.link}>{t('emp.edit')}</Text>
            </Pressable>
          </>
        )}

        <Pressable style={local.textLink} onPress={refresh} accessibilityRole="button">
          <Text style={local.link}>{refreshing ? t('emp.checking') : t('emp.checkStatus')}</Text>
        </Pressable>

        <Pressable style={local.help} onPress={contactSupport} accessibilityRole="link">
          <Text style={[shared.subtitle, local.helpText]}>
            {t('support.needHelp')} <Text style={local.helpLink}>{SUPPORT_EMAIL}</Text>
          </Text>
        </Pressable>
        <Pressable style={local.helpNext} onPress={phoneSupport} accessibilityRole="link">
          <Text style={[shared.subtitle, local.helpText]}>
            {t('support.orCall')} <Text style={local.helpLink}>{SUPPORT_PHONE_DISPLAY}</Text>
          </Text>
        </Pressable>

        <View style={local.footer}>
          <LanguageToggle />
        </View>
        <Pressable style={local.textLink} onPress={onSignOut} accessibilityRole="button">
          <Text style={local.signOut}>{t('emp.signOut')}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        scroll: { paddingBottom: 40 },
        title: {
          marginTop: 22,
          fontSize: 28,
          fontWeight: '800',
          letterSpacing: -0.7,
          color: c.text,
        },
        subtitle: { marginTop: 6, fontSize: 16, lineHeight: 23, color: c.textSecondary },
        statusRow: {
          marginTop: 18,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        },
        statusLabel: { fontSize: 14, fontWeight: '600', color: c.textSecondary },
        pill: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingHorizontal: 12,
          paddingVertical: 7,
          borderRadius: 999,
          borderWidth: 1.5,
          flexShrink: 1,
        },
        dot: { width: 8, height: 8, borderRadius: 4 },
        pillText: { fontSize: 14, fontWeight: '700', flexShrink: 1 },
        note: {
          marginTop: 16,
          padding: 16,
          borderRadius: 16,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.amber,
        },
        noteLabel: { fontSize: 12, fontWeight: '800', letterSpacing: 0.4, color: c.amber },
        noteText: { marginTop: 6, fontSize: 15, lineHeight: 22, color: c.text },
        card: {
          marginTop: 18,
          marginBottom: 6,
          borderRadius: 18,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
          overflow: 'hidden',
        },
        row: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, padding: 16 },
        rowBorder: { borderTopWidth: 1, borderTopColor: c.border },
        mark: {
          width: 24,
          height: 24,
          marginTop: 1,
          borderRadius: 12,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1.5,
          borderColor: c.borderStrong,
        },
        markDone: { backgroundColor: c.green, borderColor: c.green },
        rowTitle: { fontSize: 16, fontWeight: '700', color: c.text },
        rowDetail: { marginTop: 3, fontSize: 14, lineHeight: 20, color: c.textSecondary },
        rowDetailMissing: { color: c.amber, fontWeight: '600' },
        secondary: {
          marginTop: 12,
          paddingVertical: 14,
          borderRadius: 14,
          alignItems: 'center',
          borderWidth: 1.5,
          borderColor: c.borderStrong,
          backgroundColor: c.surface,
        },
        secondaryText: { fontSize: 16, fontWeight: '700', color: c.text },
        hint: {
          marginTop: 12,
          fontSize: 13,
          lineHeight: 19,
          color: c.textSecondary,
          textAlign: 'center',
        },
        textLink: { marginTop: 16, alignItems: 'center' },
        link: { fontSize: 15, fontWeight: '700', color: c.blue },
        help: { marginTop: 18, alignItems: 'center' },
        helpNext: { marginTop: 4, alignItems: 'center' },
        helpText: { marginTop: 0, textAlign: 'center' },
        helpLink: { color: c.text, fontWeight: '600' },
        footer: { marginTop: 16, flexDirection: 'row', justifyContent: 'center' },
        signOut: { fontSize: 14, fontWeight: '600', color: c.textSecondary },
      }),
    [c]
  );
}
