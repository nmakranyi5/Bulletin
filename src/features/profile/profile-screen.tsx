import { Session } from '@supabase/supabase-js';
import { useRouter } from 'expo-router';
import {
  BadgeCheck,
  BriefcaseBusiness,
  ChevronRight,
  CircleHelp,
  AtSign,
  Download,
  FileText,
  Flag,
  ShieldBan,
  Mail,
  MessageSquare,
  Pencil,
  Phone,
  Settings,
  ShieldCheck,
  Trash2,
  UserRound,
  Users,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../lib/app-theme';
import { formatWorkerEpa } from '../../../lib/hvac';
import { cleanProfessions, professionsSummary } from '../../../lib/trades';
import { Rating } from '../../../lib/rating';
import { supabase } from '../../../lib/supabase';
import { RatingBadge } from '../../components/rating-badge';
import { VerificationBadges } from '../../components/verification-badges';
import { VerifiedBadge } from '../../components/verified-badge';
import { kindsFor } from '../../../lib/verification';
import { Verification, fetchVerifications } from './verifications';
import { PHONE_VERIFICATION } from '../../../lib/features';
import { PhoneVerifyModal } from './phone-verify-modal';
import { fetchRatings } from './ratings';
import { phoneSupport, contactSupport, SUPPORT_PHONE_DISPLAY } from '../../../lib/support';
import { usePwaInstall } from '../../hooks/use-pwa-install';
import { useRefreshControl } from '../../hooks/use-refresh-control';
import { useSharedStyles } from '../../styles/shared';
import { ChangeEmailModal } from './change-email-modal';
import { DeleteAccountModal } from './delete-account-modal';
import { BlockedModal } from '../safety/blocked-modal';
import { FeedbackModal } from '../feedback/feedback-modal';
import { LANGUAGES, tv, useI18n, useT } from '../../../lib/i18n';
import { setEmailAlerts } from '../../../lib/notifications';

export function ProfileScreen({
  session,
  onEditProfile,
  onManagePositions,
  onReplayTutorial,
  onVerification,
  onReviewVerifications,
  onReviewReports,
  onAdminOverview,
  onBlockedChanged,
  emailVerifiedTick,
}: {
  session: Session;
  onEditProfile: () => void;
  onManagePositions: () => void;
  onReplayTutorial: () => void;
  onVerification: () => void;
  onReviewVerifications: () => void;
  onReviewReports: () => void;
  onAdminOverview: () => void;
  // After someone is unblocked, so Discover can show them again.
  onBlockedChanged?: () => void;
  // Bumps when the email was just verified, so the badge shows without leaving the tab.
  emailVerifiedTick?: number;
}) {
  const c = useTheme().colors;
  const router = useRouter();
  const shared = useSharedStyles();
  const t = useT();
  const local = useLocalStyles();
  const [profile, setProfile] = useState<{
    name: string | null;
    username: string | null;
    avatar_url: string | null;
    is_recruiter: boolean;
    company_name: string | null;
    recruiter_title: string | null;
    trade_role: string | null;
    epa_608_types: string[] | null;
    phone_verified_at: string | null;
    email_verified_at?: string | null;
    is_reviewer: boolean;
    professions?: string[] | null;
  } | null>(null);
  // Email alerts on/off. undefined = the database doesn't have the setting yet (section hidden).
  const [emailAlerts, setEmailAlertsState] = useState<boolean | undefined>(undefined);
  const [pendingVerifications, setPendingReviews] = useState(0);
  const [pendingEmployers, setPendingEmployers] = useState(0);
  const pendingReviews = pendingVerifications + pendingEmployers;
  const [openReports, setOpenReports] = useState(0);
  // You've sent a verification request that's still being reviewed.
  const [myRequestInReview, setMyRequestInReview] = useState(false);
  const [verifications, setVerifications] = useState<Verification[] | null>(null);
  const [showPhone, setShowPhone] = useState(false);
  const [rating, setRating] = useState<Rating | undefined>();
  const [loading, setLoading] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [showEmail, setShowEmail] = useState(false);
  const [showBlocked, setShowBlocked] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const { mode, setMode } = useTheme();
  const { setting, setSetting: setLanguageSetting } = useI18n();
  const { mode: installMode, install } = usePwaInstall();

  const loadProfile = async () => {
    const base =
      'name, username, avatar_url, is_recruiter, company_name, recruiter_title, trade_role, epa_608_types, phone_verified_at, is_reviewer';
    const ask = (columns: string) =>
      supabase.from('profiles').select(columns).eq('id', session.user.id).maybeSingle() as any;
    // email_verified_at comes from a newer migration; carry on without it if it isn't there yet.
    let { data, error } = await ask(`${base}, email_verified_at`);
    if (error && /email_verified_at/.test(error.message)) {
      ({ data, error } = await ask(base));
    }

    if (error) {
      Alert.alert(t('common.error'), error.message);
    } else if (data) {
      setProfile(data as any);
      // Email alerts setting, asked separately so an older database without it still works.
      supabase
        .from('profiles')
        .select('email_notifications')
        .eq('id', session.user.id)
        .maybeSingle()
        .then(({ data: row, error: alertsError }) =>
          setEmailAlertsState(
            alertsError || !row ? undefined : (row as any).email_notifications !== false
          )
        );
      // Which trades they work in (decides which badges they can earn). Asked separately so an
      // older database without trades doesn't break the profile.
      supabase
        .from('profiles')
        .select('professions')
        .eq('id', session.user.id)
        .maybeSingle()
        .then(({ data: row }) =>
          setProfile((prev) =>
            prev ? { ...prev, professions: (row as any)?.professions ?? [] } : prev
          )
        );
    }

    fetchRatings([session.user.id]).then((r) => setRating(r[session.user.id]));
    supabase
      .from('verification_requests')
      .select('id')
      .eq('status', 'pending')
      .then(({ data: rows }) => setMyRequestInReview((rows ?? []).length > 0));
    fetchVerifications([session.user.id]).then((v) => setVerifications(v[session.user.id] ?? []));
    if (data?.is_reviewer) {
      supabase
        .from('reports')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'open')
        .then(({ count }) => setOpenReports(count ?? 0));
      supabase
        .rpc('list_pending_verifications')
        .then(({ data: rows }) => setPendingReviews((rows ?? []).length));
      // Employer applications waiting for a decision count too.
      supabase
        .rpc('list_employer_applications')
        .then(({ data: rows }) => setPendingEmployers((rows ?? []).length));
    }
    setLoading(false);
  };

  useEffect(() => {
    loadProfile();
  }, [emailVerifiedTick]);

  const refreshControl = useRefreshControl(loadProfile);

  // Nothing left to verify: every check offered for your role is approved and current.
  // (Hidden until the badges have loaded so it doesn't flash in and out.)
  const fullyVerified =
    !!profile &&
    verifications !== null &&
    // Email is part of getting verified too (undefined = the database doesn't have it yet).
    profile.email_verified_at !== null &&
    kindsFor(profile.is_recruiter, profile.professions).every((k) =>
      verifications.some((v) => v.kind === k)
    );

  const roleLine = profile?.is_recruiter
    ? [profile.recruiter_title && tv(profile.recruiter_title), profile.company_name]
        .filter(Boolean)
        .join(t('profile.at'))
    : [
        // Profiles from before trades existed were all HVAC (same as their card and badges).
        // (Wait for the trades to load, so an electrician never sees "HVAC" flash by.)
        profile?.professions &&
          professionsSummary(
            cleanProfessions(profile.professions).length ? profile.professions : ['hvac']
          ),
        profile?.trade_role && tv(profile.trade_role),
        // EPA 608 is an HVAC card: only mention it for HVAC workers (or older profiles with no trade).
        profile?.professions &&
          (cleanProfessions(profile.professions).length === 0 ||
            cleanProfessions(profile.professions).includes('hvac')) &&
          formatWorkerEpa(profile.epa_608_types),
      ]
        .filter(Boolean)
        .join(' · ');

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <ScrollView
      style={shared.simpleScreen}
      refreshControl={refreshControl}
      contentContainerStyle={local.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={shared.screenHeader}>
        <Text style={shared.screenTitle}>bulletin.</Text>
        <Text style={shared.subtitle}>{t('profile.subtitle')}</Text>
      </View>

      <View style={local.profileCard}>
        <Pressable
          style={local.profileEditButton}
          hitSlop={8}
          onPress={onEditProfile}
          accessibilityRole="button"
          accessibilityLabel={t('a11y.editProfile')}
        >
          <Pencil size={16} color={c.onAccent} strokeWidth={2.4} />
        </Pressable>

        {profile?.avatar_url ? (
          <Image source={{ uri: profile.avatar_url }} style={shared.avatarPreview} />
        ) : (
          <UserRound size={72} color={c.muted} strokeWidth={1.5} />
        )}

        {loading ? (
          <Text style={local.profileSubtext}>{t('common.loading')}</Text>
        ) : (
          <>
            <Text style={local.profileName}>{profile?.name || t('profile.yourName')}</Text>
            <Text style={local.profileSubtext}>
              {profile?.username ? `@${profile.username}` : t('profile.completeProfile')}
            </Text>
            {roleLine ? <Text style={local.profileRoleLine}>{roleLine}</Text> : null}
            <RatingBadge rating={rating} />
            <VerifiedBadge
              verifiedAt={profile?.phone_verified_at}
              emailVerifiedAt={profile?.email_verified_at}
            />
            <VerificationBadges items={verifications} />
          </>
        )}
      </View>

      <View style={local.accountActions}>
        {profile?.is_recruiter && (
          <Pressable style={local.accountActionRow} onPress={onManagePositions}>
            <BriefcaseBusiness size={20} color={c.textSecondary} strokeWidth={2} />
            <Text style={local.accountActionText}>{t('profile.managePositions')}</Text>
            <ChevronRight size={18} color={c.muted} strokeWidth={2} />
          </Pressable>
        )}

        {!loading && verifications !== null && !fullyVerified && (
          <Pressable style={local.accountActionRow} onPress={onVerification}>
            <BadgeCheck size={20} color={c.textSecondary} strokeWidth={2} />
            <Text style={local.accountActionText}>{t('profile.getVerified')}</Text>
            {myRequestInReview && (
              <View style={local.inReviewPill}>
                <Text style={local.inReviewText}>{t('profile.inReview')}</Text>
              </View>
            )}
            <ChevronRight size={18} color={c.muted} strokeWidth={2} />
          </Pressable>
        )}

        {profile?.is_reviewer && (
          <Pressable style={local.accountActionRow} onPress={onReviewVerifications}>
            <ShieldCheck size={20} color={c.textSecondary} strokeWidth={2} />
            <Text style={local.accountActionText}>{t('profile.reviewVerifications')}</Text>
            {pendingReviews > 0 && (
              <View style={local.reviewCount}>
                <Text style={local.reviewCountText}>{pendingReviews}</Text>
              </View>
            )}
            <ChevronRight size={18} color={c.muted} strokeWidth={2} />
          </Pressable>
        )}

        {profile?.is_reviewer && (
          <Pressable style={local.accountActionRow} onPress={onReviewReports}>
            <Flag size={20} color={c.textSecondary} strokeWidth={2} />
            <Text style={local.accountActionText}>{t('profile.reviewReports')}</Text>
            {openReports > 0 && (
              <View style={local.reviewCount}>
                <Text style={local.reviewCountText}>{openReports}</Text>
              </View>
            )}
            <ChevronRight size={18} color={c.muted} strokeWidth={2} />
          </Pressable>
        )}

        {profile?.is_reviewer && (
          <Pressable style={local.accountActionRow} onPress={onAdminOverview}>
            <Users size={20} color={c.textSecondary} strokeWidth={2} />
            <Text style={local.accountActionText}>{t('admin.row')}</Text>
            <ChevronRight size={18} color={c.muted} strokeWidth={2} />
          </Pressable>
        )}

        {PHONE_VERIFICATION && !loading && !profile?.phone_verified_at && (
          <Pressable style={local.accountActionRow} onPress={() => setShowPhone(true)}>
            <ShieldCheck size={20} color={c.textSecondary} strokeWidth={2} />
            <Text style={local.accountActionText}>{t('profile.verifyPhone')}</Text>
            <ChevronRight size={18} color={c.muted} strokeWidth={2} />
          </Pressable>
        )}

        <Pressable
          style={[local.accountActionRow, !showSettings && { borderBottomWidth: 0 }]}
          onPress={() => setShowSettings((v) => !v)}
        >
          <Settings size={20} color={c.textSecondary} strokeWidth={2} />
          <Text style={local.accountActionText}>{t('profile.settings')}</Text>
          <ChevronRight
            size={18}
            color={c.muted}
            strokeWidth={2}
            style={showSettings ? { transform: [{ rotate: '90deg' }] } : undefined}
          />
        </Pressable>

        {showSettings && (
          <View style={local.settingsPanel}>
            <Text style={shared.sectionLabel}>{t('profile.appearance')}</Text>
            <View style={[shared.subTabBar, local.settingsToggle]}>
              {(['light', 'dark'] as const).map((m) => (
                <Pressable
                  key={m}
                  style={[shared.subTabItem, mode === m && shared.subTabItemActive]}
                  onPress={() => setMode(m)}
                >
                  <Text style={[shared.subTabText, mode === m && shared.subTabTextActive]}>
                    {m === 'light' ? t('profile.light') : t('profile.dark')}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={[shared.sectionLabel, { marginTop: 18 }]}>{t('language.title')}</Text>
            <View style={[shared.subTabBar, local.settingsToggle]}>
              {(['system', ...LANGUAGES.map((l) => l.code)] as const).map((code) => (
                <Pressable
                  key={code}
                  style={[shared.subTabItem, setting === code && shared.subTabItemActive]}
                  onPress={() => setLanguageSetting(code)}
                  accessibilityRole="button"
                >
                  <Text style={[shared.subTabText, setting === code && shared.subTabTextActive]}>
                    {code === 'system'
                      ? t('language.system')
                      : LANGUAGES.find((l) => l.code === code)!.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {emailAlerts !== undefined && (
              <>
                <Text style={[shared.sectionLabel, { marginTop: 18 }]}>{t('alerts.title')}</Text>
                {profile?.email_verified_at ? (
                  <>
                    <View style={[shared.subTabBar, local.settingsToggle]}>
                      {([true, false] as const).map((on) => (
                        <Pressable
                          key={String(on)}
                          style={[shared.subTabItem, emailAlerts === on && shared.subTabItemActive]}
                          onPress={async () => {
                            if (emailAlerts === on) return;
                            setEmailAlertsState(on);
                            const problem = await setEmailAlerts(session.user.id, on);
                            if (problem) {
                              setEmailAlertsState(!on);
                              Alert.alert(t('common.error'), t('alerts.saveFailed'));
                            }
                          }}
                          accessibilityRole="button"
                        >
                          <Text
                            style={[
                              shared.subTabText,
                              emailAlerts === on && shared.subTabTextActive,
                            ]}
                          >
                            {on ? t('alerts.on') : t('alerts.off')}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                    <Text style={[shared.chipHint, { marginTop: 8 }]}>{t('alerts.hint')}</Text>
                  </>
                ) : (
                  <>
                    <Text style={[shared.chipHint, { marginTop: 4 }]}>{t('alerts.needEmail')}</Text>
                    <Pressable
                      style={local.replayRow}
                      onPress={onVerification}
                      accessibilityRole="button"
                    >
                      <Text style={local.replayText}>{t('alerts.verify')}</Text>
                      <ChevronRight size={18} color={c.muted} strokeWidth={2} />
                    </Pressable>
                  </>
                )}
              </>
            )}

            {installMode && (
              <Pressable
                style={local.replayRow}
                onPress={() => {
                  if (installMode === 'prompt') install();
                  else Alert.alert(t('install.iosTitle'), t('install.iosSteps'));
                }}
                accessibilityRole="button"
              >
                <Download size={18} color={c.textSecondary} strokeWidth={2.2} />
                <Text style={local.replayText}>{t('install.row')}</Text>
              </Pressable>
            )}

            <Pressable style={local.replayRow} onPress={onReplayTutorial}>
              <CircleHelp size={18} color={c.textSecondary} strokeWidth={2.2} />
              <Text style={local.replayText}>{t('profile.replayTour')}</Text>
            </Pressable>

            <Pressable style={local.replayRow} onPress={contactSupport} accessibilityRole="button">
              <Mail size={18} color={c.textSecondary} strokeWidth={2.2} />
              <Text style={local.replayText}>{t('support.row')}</Text>
            </Pressable>

            <Pressable style={local.replayRow} onPress={phoneSupport} accessibilityRole="button">
              <Phone size={18} color={c.textSecondary} strokeWidth={2.2} />
              <Text style={local.replayText}>
                {t('support.phoneRow')} · {SUPPORT_PHONE_DISPLAY}
              </Text>
            </Pressable>

            <Pressable
              style={local.replayRow}
              onPress={() => setShowFeedback(true)}
              accessibilityRole="button"
            >
              <MessageSquare size={18} color={c.textSecondary} strokeWidth={2.2} />
              <Text style={local.replayText}>{t('feedback.row')}</Text>
            </Pressable>

            {!!session.user.email && (
              <Pressable
                style={local.replayRow}
                onPress={() => setShowEmail(true)}
                accessibilityRole="button"
              >
                <AtSign size={18} color={c.textSecondary} strokeWidth={2.2} />
                <Text style={local.replayText}>{t('email.row')}</Text>
              </Pressable>
            )}

            <Pressable
              style={local.replayRow}
              onPress={() => setShowBlocked(true)}
              accessibilityRole="button"
            >
              <ShieldBan size={18} color={c.textSecondary} strokeWidth={2.2} />
              <Text style={local.replayText}>{t('safety.blockedPeople')}</Text>
            </Pressable>

            <Pressable
              style={local.replayRow}
              onPress={() => router.push('/privacy' as any)}
              accessibilityRole="link"
            >
              <FileText size={18} color={c.textSecondary} strokeWidth={2.2} />
              <Text style={local.replayText}>{t('legal.privacy')}</Text>
            </Pressable>

            <Pressable
              style={local.replayRow}
              onPress={() => router.push('/terms' as any)}
              accessibilityRole="link"
            >
              <FileText size={18} color={c.textSecondary} strokeWidth={2.2} />
              <Text style={local.replayText}>{t('legal.terms')}</Text>
            </Pressable>

            <Pressable style={local.deleteAccountRow} onPress={() => setShowDelete(true)}>
              <Trash2 size={18} color={c.danger} strokeWidth={2.2} />
              <Text style={local.deleteAccountText}>{t('profile.deleteAccount')}</Text>
            </Pressable>
          </View>
        )}
      </View>

      <Pressable style={local.signOutButton} onPress={handleSignOut}>
        <Text style={local.signOutText}>{t('profile.signOut')}</Text>
      </Pressable>

      <PhoneVerifyModal
        visible={showPhone}
        onClose={() => setShowPhone(false)}
        onVerified={() => {
          setShowPhone(false);
          loadProfile();
        }}
      />

      <FeedbackModal visible={showFeedback} onClose={() => setShowFeedback(false)} />

      <ChangeEmailModal
        visible={showEmail}
        currentEmail={session.user.email ?? ''}
        onClose={() => setShowEmail(false)}
      />

      <BlockedModal
        visible={showBlocked}
        onClose={() => setShowBlocked(false)}
        onChanged={() => onBlockedChanged?.()}
      />

      <DeleteAccountModal
        visible={showDelete}
        userId={session.user.id}
        isRecruiter={!!profile?.is_recruiter}
        onCancel={() => setShowDelete(false)}
      />
    </ScrollView>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        profileName: {
          fontSize: 20,
          fontWeight: '800',
          color: c.text,
          marginTop: 8,
        },

        scrollContent: {
          width: '100%',
          maxWidth: 820,
          alignSelf: 'center',
          paddingBottom: 24,
        },

        inReviewPill: {
          paddingHorizontal: 9,
          paddingVertical: 3,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: c.amber,
        },

        inReviewText: {
          fontSize: 11,
          fontWeight: '800',
          color: c.amber,
        },

        reviewCount: {
          minWidth: 22,
          height: 22,
          paddingHorizontal: 6,
          borderRadius: 11,
          backgroundColor: c.danger,
          alignItems: 'center',
          justifyContent: 'center',
        },

        reviewCountText: {
          fontSize: 12,
          fontWeight: '800',
          color: c.white,
        },

        replayRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          marginTop: 18,
          paddingVertical: 10,
          minHeight: 44,
        },

        replayText: {
          fontSize: 15,
          fontWeight: '600',
          color: c.text,
        },

        deleteAccountRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          marginTop: 18,
          paddingVertical: 10,
        },

        deleteAccountText: {
          fontSize: 15,
          fontWeight: '600',
          color: c.danger,
        },

        profileRoleLine: {
          marginTop: 6,
          fontSize: 13,
          fontWeight: '600',
          color: c.textStrong,
          textAlign: 'center',
        },

        profileSubtext: {
          fontSize: 14,
          color: c.textSecondary,
        },

        settingsPanel: {
          paddingHorizontal: 16,
          paddingTop: 14,
          paddingBottom: 6,
          borderBottomWidth: 1,
          borderBottomColor: c.border,
        },

        settingsToggle: {
          marginHorizontal: 0,
          marginTop: 8,
        },

        signOutButton: {
          marginTop: 20,
          marginHorizontal: 22,
          paddingVertical: 14,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: c.danger,
          alignItems: 'center',
        },

        signOutText: {
          color: c.danger,
          fontWeight: '700',
          fontSize: 15,
        },

        profileCard: {
          marginTop: 24,
          marginHorizontal: 22,
          padding: 28,
          borderRadius: 24,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
          alignItems: 'center',
          gap: 6,
          position: 'relative',
        },

        profileEditButton: {
          position: 'absolute',
          top: 14,
          right: 14,
          width: 32,
          height: 32,
          borderRadius: 16,
          backgroundColor: c.accent,
          alignItems: 'center',
          justifyContent: 'center',
        },

        accountActions: {
          marginTop: 16,
          marginHorizontal: 22,
          borderRadius: 18,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
          overflow: 'hidden',
        },

        accountActionRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingHorizontal: 18,
          paddingVertical: 16,
          borderBottomWidth: 1,
          borderBottomColor: c.border,
        },

        accountActionText: {
          flex: 1,
          fontSize: 15,
          fontWeight: '600',
          color: c.text,
        },
      }),
    [c]
  );
}
