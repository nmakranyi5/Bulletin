import { BadgeCheck, FileText } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../../lib/app-theme';
import { formatExpiry, isFutureDate } from '../../../lib/employer';
import { useT } from '../../../lib/i18n';
import { supabase } from '../../../lib/supabase';
import { professionLabel, isProfession } from '../../../lib/trades';
import { isImagePath } from '../../../lib/verification';
import { ReasonModal } from '../../components/reason-modal';

export type EmployerApplicationRow = {
  user_id: string;
  submitted_at: string;
  name: string | null;
  company_name: string | null;
  email: string | null;
  phone: string | null;
  phone_verified: boolean;
  trades: string[];
  license_number: string | null;
  license_state: string | null;
  no_license: boolean;
  no_license_note: string | null;
  zip: string | null;
  website: string | null;
  insurance_paths: string[];
  insurance_expires: string | null;
  insurance_waived: boolean;
};

const BUCKET = 'verification-docs';

// Employer applications waiting for a decision (reviewers only). Loaded together with the
// signed links to their insurance files.
export function useEmployerReviews() {
  const [items, setItems] = useState<EmployerApplicationRow[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.rpc('list_employer_applications');
    if (err) {
      // (Before the migration has been run there is nothing to show.)
      setError(err.message);
      setItems([]);
      return;
    }
    setError(null);
    const rows = (data ?? []) as EmployerApplicationRow[];
    setItems(rows);
    const paths = rows.flatMap((r) => r.insurance_paths ?? []);
    if (paths.length > 0) {
      const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 60 * 60);
      const map: Record<string, string> = {};
      (signed ?? []).forEach((s) => {
        if (s.path && s.signedUrl) map[s.path] = s.signedUrl;
      });
      setUrls(map);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { items, urls, error, reload: load };
}

const NEEDS_INFO = ['license', 'insurance', 'details', 'other'] as const;
const REJECT = ['unverified', 'ineligible', 'other'] as const;
type NeedsKey = (typeof NEEDS_INFO)[number];
type RejectKey = (typeof REJECT)[number];

// An employer application with everything a reviewer needs and Approve / Needs info / Decline.
export function EmployerReviewCard({
  row,
  urls,
  onView,
  onDecided,
}: {
  row: EmployerApplicationRow;
  urls: Record<string, string>;
  onView: (url: string, title: string) => void;
  onDecided: () => void;
}) {
  const c = useTheme().colors;
  const t = useT();
  const local = useLocalStyles();
  const [asking, setAsking] = useState<'needs_info' | 'rejected' | null>(null);
  const [busy, setBusy] = useState(false);

  const label = row.company_name || row.name || t('interests.unknown');
  const insuranceOk =
    row.insurance_waived ||
    (row.insurance_paths.length > 0 &&
      !!row.insurance_expires &&
      isFutureDate(row.insurance_expires));
  const trades = row.trades.map((p) => (isProfession(p) ? professionLabel(p) : p)).join(', ');

  const decide = async (decision: 'approved' | 'needs_info' | 'rejected', note: string | null) => {
    setBusy(true);
    const { error } = await supabase.rpc('decide_employer_application', {
      p_user: row.user_id,
      p_decision: decision,
      p_note: note,
    });
    setBusy(false);
    if (error) {
      Alert.alert(t('erv.couldNotSave'), error.message);
      return false;
    }
    onDecided();
    return true;
  };

  const approve = () =>
    Alert.alert(t('erv.approveTitle', { name: label }), t('erv.approveBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('rev.approve'), onPress: () => decide('approved', null) },
    ]);

  return (
    <View style={local.card}>
      <View style={local.titleRow}>
        <Text style={local.kind}>{t('erv.kind')}</Text>
        <Text style={local.role}>{t('rev.recruiter')}</Text>
      </View>
      <Text style={local.name}>{label}</Text>
      <View style={local.facts}>
        <Text style={local.fact}>{t('erv.contact', { name: row.name ?? '-' })}</Text>
        {row.email ? <Text style={local.fact}>{row.email}</Text> : null}
        {row.phone ? (
          <Text style={local.fact}>
            {row.phone}
            {row.phone_verified ? ` · ${t('ui.phoneVerified')}` : ''}
          </Text>
        ) : null}
        <Text style={local.fact}>{t('erv.trades', { value: trades || '-' })}</Text>
        {row.no_license ? (
          <Text style={[local.fact, local.warn]}>
            {t('erv.noLicense', { note: row.no_license_note ?? '' })}
          </Text>
        ) : (
          <Text style={local.fact}>
            {t('rev.license', {
              number: row.license_number ?? '-',
              state: row.license_state ?? 'CA',
            })}
          </Text>
        )}
        <Text style={local.fact}>{t('erv.zip', { value: row.zip ?? '-' })}</Text>
        {row.website ? (
          <Text
            style={[local.fact, local.link]}
            onPress={() => Linking.openURL(row.website!).catch(() => {})}
            accessibilityRole="link"
          >
            {row.website}
          </Text>
        ) : null}
      </View>

      <Text style={local.sectionLabel}>{t('erv.insurance')}</Text>
      {row.insurance_paths.length === 0 ? (
        <Text style={[local.fact, local.warn]}>
          {row.insurance_waived ? t('erv.insuranceWaived') : t('erv.insuranceMissing')}
        </Text>
      ) : (
        <>
          <Text style={[local.fact, !insuranceOk && local.warn]}>
            {row.insurance_expires
              ? t('erv.expires', { date: formatExpiry(row.insurance_expires) })
              : t('erv.noExpiry')}
          </Text>
          {row.insurance_paths.map((path) => {
            const url = urls[path];
            if (!url) {
              return (
                <Text key={path} style={local.missingFile}>
                  {t('rev.missingFile')}
                </Text>
              );
            }
            return isImagePath(path) ? (
              <Pressable
                key={path}
                onPress={() => onView(url, label)}
                accessibilityRole="button"
                accessibilityLabel={t('a11y.viewImage')}
              >
                <Image source={{ uri: url }} style={local.image} resizeMode="contain" />
              </Pressable>
            ) : (
              <Pressable key={path} style={local.docButton} onPress={() => onView(url, label)}>
                <FileText size={16} color={c.text} strokeWidth={2.2} />
                <Text style={local.docText}>{t('rev.openDocument')}</Text>
              </Pressable>
            );
          })}
        </>
      )}

      {!insuranceOk && <Text style={local.hint}>{t('erv.waitsForInsurance')}</Text>}

      <View style={local.actions}>
        <Pressable
          style={[local.secondary, busy && local.disabled]}
          onPress={() => setAsking('rejected')}
          disabled={busy}
        >
          <Text style={local.rejectText}>{t('erv.decline')}</Text>
        </Pressable>
        <Pressable
          style={[local.secondary, local.neutral, busy && local.disabled]}
          onPress={() => setAsking('needs_info')}
          disabled={busy}
        >
          <Text style={local.neutralText}>{t('erv.needsInfo')}</Text>
        </Pressable>
      </View>
      <Pressable
        style={[local.approve, (busy || !insuranceOk) && local.disabled]}
        onPress={approve}
        disabled={busy || !insuranceOk}
      >
        <BadgeCheck size={16} color={c.onAccent} strokeWidth={2.4} />
        <Text style={local.approveText}>{t('rev.approve')}</Text>
      </Pressable>

      <ReasonModal<NeedsKey>
        visible={asking === 'needs_info'}
        title={t('erv.needsInfoTitle')}
        subtitle={t('erv.noteSubtitle', { name: label })}
        options={NEEDS_INFO.map((key) => ({ key, label: t(`erv.ni.${key}`) }))}
        submitLabel={t('erv.sendBack')}
        neutral
        onCancel={() => setAsking(null)}
        onSubmit={async (key, note) => {
          const ok = await decide(
            'needs_info',
            [key === 'other' ? '' : t(`erv.ni.${key}`), note ?? ''].join(' ').trim()
          );
          if (ok) setAsking(null);
          return ok;
        }}
      />
      <ReasonModal<RejectKey>
        visible={asking === 'rejected'}
        title={t('erv.declineTitle')}
        subtitle={t('erv.noteSubtitle', { name: label })}
        options={REJECT.map((key) => ({ key, label: t(`erv.rj.${key}`) }))}
        submitLabel={t('erv.declineSubmit')}
        onCancel={() => setAsking(null)}
        onSubmit={async (key, note) => {
          const ok = await decide(
            'rejected',
            [key === 'other' ? '' : t(`erv.rj.${key}`), note ?? ''].join(' ').trim()
          );
          if (ok) setAsking(null);
          return ok;
        }}
      />
    </View>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        card: {
          padding: 16,
          borderRadius: 20,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
          gap: 8,
        },
        titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
        kind: { fontSize: 13, fontWeight: '800', color: c.textSecondary, letterSpacing: 0.4 },
        role: { fontSize: 12, fontWeight: '700', color: c.textSecondary },
        name: { fontSize: 18, fontWeight: '800', color: c.text },
        facts: { gap: 2 },
        fact: { fontSize: 14, color: c.textSecondary },
        warn: { color: c.amber, fontWeight: '600' },
        link: { color: c.blue, fontWeight: '600' },
        sectionLabel: { marginTop: 6, fontSize: 12, fontWeight: '800', color: c.textSecondary },
        hint: { fontSize: 13, lineHeight: 19, color: c.textSecondary },
        image: { width: '100%', height: 220, borderRadius: 12, backgroundColor: c.surfaceAlt },
        docButton: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingVertical: 12,
          paddingHorizontal: 14,
          borderRadius: 12,
          backgroundColor: c.surfaceAlt,
        },
        docText: { fontSize: 14, fontWeight: '700', color: c.text },
        missingFile: { fontSize: 13, fontWeight: '600', color: c.danger },
        actions: { flexDirection: 'row', gap: 10, marginTop: 6 },
        secondary: {
          flex: 1,
          alignItems: 'center',
          paddingVertical: 12,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: c.danger,
        },
        neutral: { borderColor: c.borderStrong },
        rejectText: { fontSize: 15, fontWeight: '700', color: c.danger },
        neutralText: { fontSize: 15, fontWeight: '700', color: c.text },
        approve: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          paddingVertical: 12,
          borderRadius: 14,
          backgroundColor: c.accent,
        },
        approveText: { fontSize: 15, fontWeight: '700', color: c.onAccent },
        disabled: { opacity: 0.5 },
      }),
    [c]
  );
}
