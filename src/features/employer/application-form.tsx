import { Session } from '@supabase/supabase-js';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { Check, FileText, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useTheme } from '../../../lib/app-theme';
import {
  EmployerApplication,
  MAX_INSURANCE_FILES,
  cleanTrades,
  cleanZip,
  formatExpiry,
  isFutureDate,
  isZip,
  normalizeWebsite,
  parseExpiry,
} from '../../../lib/employer';
import { useT } from '../../../lib/i18n';
import { PHONE_VERIFICATION } from '../../../lib/features';
import { LEGAL_UPDATED } from '../../../lib/legal-content';
import { supabase } from '../../../lib/supabase';
import { PROFESSIONS, Profession, professionLabel } from '../../../lib/trades';
import { evidenceExtension } from '../../../lib/verification';
import { ChipSelect } from '../../components/chip-select';
import { StepForm } from '../../components/step-form';
import { uploadFileToBucket } from '../profile/upload';
import { useSharedStyles } from '../../styles/shared';
import { EmployerPhone } from './employer-phone';
import { EmployerProfile } from './use-employer-application';

type StepKey = 'account' | 'business' | 'insurance';
const STEP_ORDER: StepKey[] = ['account', 'business', 'insurance'];

type Save = (
  step: 'account' | 'business' | 'insurance' | 'pending',
  data: Record<string, unknown>
) => Promise<boolean>;

// The three application screens: account, business & license, insurance. First time through they
// are shown one at a time (and each saves as you go); editing later shows them all together.
export function ApplicationForm({
  session,
  app,
  profile,
  mode,
  startAt,
  save,
  submit,
  reload,
  onDone,
  onExit,
}: {
  session: Session;
  app: EmployerApplication | null;
  profile: EmployerProfile | null;
  mode: 'wizard' | 'edit';
  startAt: StepKey;
  save: Save;
  submit: () => Promise<boolean>;
  reload: () => Promise<void>;
  // Finished (submitted, or saved when editing).
  onDone: () => void;
  // The X (wizard) or back arrow (editing).
  onExit: () => void;
}) {
  const c = useTheme().colors;
  const shared = useSharedStyles();
  const t = useT();
  const router = useRouter();
  const local = useLocalStyles();
  const wizard = mode === 'wizard';

  const [stepIndex, setStepIndex] = useState(Math.max(0, STEP_ORDER.indexOf(startAt)));
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState(profile?.name ?? '');
  const [company, setCompany] = useState(profile?.company_name ?? '');
  const [agreed, setAgreed] = useState(!!app?.terms_accepted_at);

  const [trades, setTrades] = useState<Profession[]>(cleanTrades(app?.trades));
  const [license, setLicense] = useState(app?.license_number ?? '');
  const [noLicense, setNoLicense] = useState(!!app?.no_license);
  const [noLicenseNote, setNoLicenseNote] = useState(app?.no_license_note ?? '');
  const [zip, setZip] = useState(app?.zip ?? '');
  const [website, setWebsite] = useState(app?.website ?? '');

  const [paths, setPaths] = useState<string[]>(app?.insurance_paths ?? []);
  const [names, setNames] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [expires, setExpires] = useState(formatExpiry(app?.insurance_expires));

  // The number is confirmed when the account says so and it is the one on the application.
  const verifiedPhone = profile?.phone_verified_at && app?.phone ? app.phone : null;

  const problem = (key: string): { title: string; message: string } | null => {
    const missing = t('common.missingInfo');
    if (key === 'account') {
      if (!name.trim()) return { title: missing, message: t('emp.errName') };
      if (!company.trim()) return { title: missing, message: t('emp.errCompany') };
      if (!agreed) return { title: missing, message: t('emp.errTerms') };
    }
    if (key === 'business') {
      if (trades.length === 0) return { title: missing, message: t('emp.errTrades') };
      if (!isZip(zip)) return { title: missing, message: t('emp.errZip') };
      if (noLicense) {
        if (!noLicenseNote.trim()) return { title: missing, message: t('emp.errNoLicenseNote') };
      } else if (!license.trim()) {
        return { title: missing, message: t('emp.errLicense') };
      }
      if (normalizeWebsite(website) === null) {
        return { title: missing, message: t('emp.errWebsite') };
      }
    }
    if (key === 'insurance') {
      if (paths.length === 0 && wizard) return { title: missing, message: t('emp.errInsFile') };
      if (paths.length > 0) {
        const iso = parseExpiry(expires);
        if (!iso) return { title: missing, message: t('emp.errInsDate') };
        if (!isFutureDate(iso)) return { title: missing, message: t('emp.errInsPast') };
      }
    }
    return null;
  };

  // What one screen sends to be saved.
  const dataFor = (key: StepKey): Record<string, unknown> => {
    if (key === 'account') {
      return {
        name: name.trim(),
        company_name: company.trim(),
        // Only log the agreement the first time (not every time they come back).
        ...(agreed &&
          !app?.terms_accepted_at && { accept_terms: true, terms_version: LEGAL_UPDATED }),
      };
    }
    if (key === 'business') {
      return {
        trades,
        license_number: noLicense ? '' : license.trim(),
        no_license: noLicense,
        no_license_note: noLicense ? noLicenseNote.trim() : '',
        zip,
        website: normalizeWebsite(website) ?? '',
      };
    }
    const iso = parseExpiry(expires);
    return {
      insurance_paths: paths,
      insurance_expires: iso && isFutureDate(iso) ? iso : '',
      insurance_later: paths.length === 0,
    };
  };

  const saveStep = async (key: StepKey): Promise<boolean> => {
    return save(key, dataFor(key));
  };

  const onStepChange = async (index: number) => {
    if (index > stepIndex) {
      setBusy(true);
      const ok = await saveStep(STEP_ORDER[stepIndex]);
      setBusy(false);
      if (!ok) return;
    }
    setStepIndex(index);
  };

  // Last button: save everything on the screen and send it in.
  const onSubmit = async () => {
    setBusy(true);
    try {
      if (wizard) {
        if (!(await saveStep('insurance'))) return;
        if (!(await submit())) return;
        onDone();
        return;
      }
      for (const key of STEP_ORDER) {
        const p = problem(key);
        if (p) {
          Alert.alert(p.title, p.message);
          setStepIndex(STEP_ORDER.indexOf(key));
          return;
        }
      }
      for (const key of STEP_ORDER) {
        if (!(await saveStep(key))) return;
      }
      // Fixing a "needs info" or rejected application sends it back for review.
      if (profile?.employer_status !== 'pending' && !(await submit())) return;
      onDone();
    } finally {
      setBusy(false);
    }
  };

  // "Add it later": send the application without the certificate.
  const skipInsurance = async () => {
    setBusy(true);
    try {
      const data = { insurance_paths: paths, insurance_later: true } as Record<string, unknown>;
      const iso = parseExpiry(expires);
      if (iso && isFutureDate(iso)) data.insurance_expires = iso;
      if (!(await save('insurance', data))) return;
      if (!(await submit())) return;
      onDone();
    } finally {
      setBusy(false);
    }
  };

  const addFile = async () => {
    if (paths.length >= MAX_INSURANCE_FILES || uploading) return;
    const result = await DocumentPicker.getDocumentAsync({
      type: ['image/*', 'application/pdf'],
      copyToCacheDirectory: true,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    const mime = asset.mimeType ?? 'application/octet-stream';
    setUploading(true);
    try {
      const ext = evidenceExtension(asset.name, mime);
      const path = `${session.user.id}/employer-insurance-${Date.now()}.${ext}`;
      await uploadFileToBucket('verification-docs', path, asset.uri, mime);
      const next = [...paths, path];
      setPaths(next);
      setNames((prev) => ({ ...prev, [path]: asset.name }));
      await save('insurance', { insurance_paths: next, insurance_later: false });
    } catch (err: any) {
      Alert.alert(t('emp.errFile'), err?.message ?? '');
    } finally {
      setUploading(false);
    }
  };

  const removeFile = async (path: string) => {
    const next = paths.filter((p) => p !== path);
    setPaths(next);
    await save('insurance', { insurance_paths: next, insurance_later: next.length === 0 });
    supabase.storage
      .from('verification-docs')
      .remove([path])
      .catch(() => {});
  };

  // "I agree to the {terms} and {privacy}." with the two names as links.
  const agreeParts = t('emp.agree').split(/(\{terms\}|\{privacy\})/);

  const steps = [
    { key: 'account', title: t('emp.account.title'), subtitle: t('emp.account.sub') },
    { key: 'business', title: t('emp.business.title'), subtitle: t('emp.business.sub') },
    { key: 'insurance', title: t('emp.insurance.title'), subtitle: t('emp.insurance.sub') },
  ];

  const renderStep = (key: string) => {
    if (key === 'account') {
      return (
        <>
          <TextInput
            style={shared.authInput}
            placeholder={t('emp.name')}
            placeholderTextColor={c.muted}
            value={name}
            onChangeText={setName}
            autoComplete="name"
            maxLength={80}
          />
          <TextInput
            style={shared.authInput}
            placeholder={t('emp.company')}
            placeholderTextColor={c.muted}
            value={company}
            onChangeText={setCompany}
            autoComplete="organization"
            maxLength={120}
          />

          {PHONE_VERIFICATION && (
            <EmployerPhone
              verifiedPhone={verifiedPhone}
              initialPhone={app?.phone ?? ''}
              beforeSend={(e164) =>
                // Saves the number, who they are, and that they agreed to account texts.
                save('account', {
                  phone: e164,
                  name: name.trim(),
                  company_name: company.trim(),
                  ...(!app?.sms_consent_at && { sms_consent: true, terms_version: LEGAL_UPDATED }),
                })
              }
              onVerified={reload}
            />
          )}

          <Pressable
            style={local.agreeRow}
            onPress={() => setAgreed((v) => !v)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: agreed }}
          >
            <View style={[local.box, agreed && local.boxOn]}>
              {agreed && <Check size={14} color={c.onAccent} strokeWidth={3} />}
            </View>
            <Text style={local.agreeText}>
              {agreeParts.map((part, i) =>
                part === '{terms}' ? (
                  <Text key={i} style={local.link} onPress={() => router.push('/terms' as any)}>
                    {t('legal.terms')}
                  </Text>
                ) : part === '{privacy}' ? (
                  <Text key={i} style={local.link} onPress={() => router.push('/privacy' as any)}>
                    {t('legal.privacy')}
                  </Text>
                ) : (
                  part
                )
              )}
            </Text>
          </Pressable>
        </>
      );
    }

    if (key === 'business') {
      return (
        <>
          <ChipSelect
            label={t('emp.trades')}
            options={PROFESSIONS.map((p) => professionLabel(p))}
            selected={trades.map((p) => professionLabel(p))}
            onToggle={(o) => {
              const picked = PROFESSIONS.find((p) => professionLabel(p) === o);
              if (!picked) return;
              setTrades((prev) =>
                prev.includes(picked)
                  ? prev.filter((p) => p !== picked)
                  : cleanTrades([...prev, picked])
              );
            }}
          />

          {!noLicense ? (
            <>
              <TextInput
                style={shared.authInput}
                placeholder={t('emp.license')}
                placeholderTextColor={c.muted}
                value={license}
                onChangeText={setLicense}
                autoCapitalize="characters"
                maxLength={40}
              />
              <Text style={local.hint}>{t('emp.licenseHint')}</Text>
            </>
          ) : (
            <>
              <TextInput
                style={[shared.authInput, shared.authTextArea]}
                placeholder={t('emp.noLicenseNote')}
                placeholderTextColor={c.muted}
                value={noLicenseNote}
                onChangeText={setNoLicenseNote}
                multiline
                maxLength={500}
              />
              <Text style={local.hint}>{t('emp.noLicenseHint')}</Text>
            </>
          )}
          <Pressable
            onPress={() => setNoLicense((v) => !v)}
            hitSlop={8}
            accessibilityRole="button"
            style={local.toggleLink}
          >
            <Text style={local.link}>{noLicense ? t('emp.haveLicense') : t('emp.noLicense')}</Text>
          </Pressable>

          <TextInput
            style={shared.authInput}
            placeholder={t('emp.zip')}
            placeholderTextColor={c.muted}
            value={zip}
            onChangeText={(v) => setZip(cleanZip(v))}
            keyboardType="number-pad"
            autoComplete="postal-code"
            maxLength={5}
          />
          <TextInput
            style={shared.authInput}
            placeholder={t('emp.website')}
            placeholderTextColor={c.muted}
            value={website}
            onChangeText={setWebsite}
            autoCapitalize="none"
            keyboardType="url"
            autoComplete="url"
          />
        </>
      );
    }

    return (
      <>
        <Text style={shared.sectionLabel}>{t('emp.insFiles')}</Text>
        {paths.map((path, i) => (
          <View key={path} style={local.fileRow}>
            <FileText size={18} color={c.textSecondary} strokeWidth={2} />
            <Text style={local.fileName} numberOfLines={1}>
              {names[path] ?? `${t('emp.insFiles')} ${i + 1}`}
            </Text>
            <Pressable
              onPress={() => removeFile(path)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t('emp.insRemove')}
            >
              <X size={18} color={c.textSecondary} strokeWidth={2.2} />
            </Pressable>
          </View>
        ))}
        {paths.length < MAX_INSURANCE_FILES && (
          <Pressable
            style={[local.pick, uploading && shared.authButtonDisabled]}
            onPress={addFile}
            disabled={uploading}
            accessibilityRole="button"
          >
            <Text style={local.pickText}>
              {uploading
                ? t('emp.insUploading')
                : paths.length === 0
                  ? t('emp.insAdd')
                  : t('emp.insAddMore')}
            </Text>
          </Pressable>
        )}
        <Text style={local.hint}>{t('emp.insHint')}</Text>

        <TextInput
          style={shared.authInput}
          placeholder={t('emp.insExpires')}
          placeholderTextColor={c.muted}
          value={expires}
          onChangeText={setExpires}
          keyboardType="numbers-and-punctuation"
          maxLength={10}
        />
        <Text style={local.hint}>{t('emp.insExpiresHint')}</Text>

        {wizard && (
          <>
            <Pressable
              onPress={skipInsurance}
              disabled={busy}
              hitSlop={8}
              accessibilityRole="button"
              style={local.toggleLink}
            >
              <Text style={local.link}>{t('emp.insLater')}</Text>
            </Pressable>
            <Text style={local.hint}>{t('emp.insLaterHint')}</Text>
          </>
        )}
      </>
    );
  };

  const resubmitting = !wizard && profile?.employer_status !== 'pending';

  return (
    <StepForm
      steps={steps}
      stepIndex={stepIndex}
      onStepChange={onStepChange}
      wizard={wizard}
      renderStep={renderStep}
      stepProblem={problem}
      onSubmit={onSubmit}
      submitting={busy}
      submitLabel={t('emp.submit')}
      saveLabel={resubmitting ? t('emp.resubmit') : t('emp.saveChanges')}
      editingSubtitle={t('emp.editSub')}
      exit={
        wizard
          ? { kind: 'close', label: t('emp.signOut'), onPress: onExit }
          : { kind: 'back', label: t('common.back'), onPress: onExit }
      }
    />
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        hint: { marginTop: 8, fontSize: 13, lineHeight: 19, color: c.textSecondary },
        link: { fontSize: 14, fontWeight: '700', color: c.blue },
        toggleLink: { marginTop: 12, alignSelf: 'flex-start' },
        agreeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 22 },
        agreeText: { flex: 1, fontSize: 14, lineHeight: 21, color: c.text },
        box: {
          width: 22,
          height: 22,
          marginTop: 1,
          borderRadius: 6,
          borderWidth: 1.5,
          borderColor: c.borderStrong,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: c.surface,
        },
        boxOn: { backgroundColor: c.accent, borderColor: c.accent },
        fileRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          marginTop: 8,
          paddingHorizontal: 14,
          paddingVertical: 12,
          borderRadius: 14,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
        },
        fileName: { flex: 1, fontSize: 14, color: c.text },
        pick: {
          marginTop: 8,
          paddingVertical: 16,
          borderRadius: 14,
          alignItems: 'center',
          borderWidth: 1.5,
          borderStyle: 'dashed',
          borderColor: c.borderStrong,
          backgroundColor: c.surface,
        },
        pickText: { fontSize: 15, fontWeight: '700', color: c.text },
      }),
    [c]
  );
}
