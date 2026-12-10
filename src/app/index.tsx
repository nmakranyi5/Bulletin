import { Session } from '@supabase/supabase-js';
import { ReactNode, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsDesktop } from '../hooks/use-desktop';

import { useTheme } from '../../lib/app-theme';
import { tourSteps } from '../../lib/tutorial';
import { canUnlockMore, interestCap, MAX_INTERESTS_FULL } from '../../lib/email-verification';
import {
  CredentialCongratsModal,
  useCredentialCongrats,
} from '../features/profile/credential-congrats';
import { EmployerWelcomeModal, useEmployerWelcome } from '../features/employer/employer-welcome';
import { VerifyEmailModal } from '../features/profile/verify-email-modal';
import { closeReasonsFor } from '../../lib/close-reasons';
import { reasonsFor } from '../../lib/decline-reasons';
import { supabase } from '../../lib/supabase';
import { LoadingScreen } from '../components/loading-screen';
import { TabBar, TabKey } from '../components/tab-bar';
import { EmployerFlow } from '../features/employer/employer-flow';
import { GuestFlow } from '../features/guest/guest-flow';
import { ResetPasswordScreen } from '../features/auth/reset-password-screen';
import { useAuthSession } from '../features/auth/use-auth-session';
import { DiscoverScreen } from '../features/discover/discover-screen';
import { PositionPickerModal } from '../features/discover/position-picker-modal';
import { useDiscover } from '../features/discover/use-discover';
import { useSwipeDeck } from '../features/discover/use-swipe-deck';
import { DeclineModal } from '../features/interests/decline-modal';
import { InterestRow } from '../types';
import { InterestsScreen } from '../features/interests/interests-screen';
import { useClosedPositionNotices } from '../features/interests/use-closed-position-notices';
import { useDeclineNotices } from '../features/interests/use-decline-notices';
import { useInterests } from '../features/interests/use-interests';
import { ChatScreen } from '../features/messages/chat-screen';
import { CloseChatModal } from '../features/messages/close-chat-modal';
import { MessagesScreen } from '../features/messages/messages-screen';
import { useMatches } from '../features/messages/use-matches';
import { useReplyWindowNotices } from '../features/messages/use-reply-window-notices';
import { ProfileDetailModal } from '../features/profile/profile-detail-modal';
import { SafetyHost } from '../features/safety/safety-host';
import { SafetyTarget } from '../features/safety/safety';
import { OnboardingScreen } from '../features/profile/onboarding-screen';
import { PositionsScreen } from '../features/profile/positions-screen';
import { AdminOverviewScreen } from '../features/profile/admin-overview-screen';
import { ReviewReportsScreen } from '../features/profile/review-reports-screen';
import { ReviewVerificationsScreen } from '../features/profile/review-verifications-screen';
import { VerificationScreen } from '../features/profile/verification-screen';
import { ProfileScreen } from '../features/profile/profile-screen';
import { usePositionReminders } from '../features/profile/use-position-reminders';
import { useMyProfile } from '../features/profile/use-my-profile';
import { InstallNudgeModal, useInstallNudge } from '../features/install/install-nudge';
import { useNotifyLanguage } from '../features/profile/use-notify-language';
import { TutorialOverlay } from '../features/tutorial/tutorial-overlay';
import { markTutorialOffer, useTutorial } from '../features/tutorial/use-tutorial';
import { useResponseTimers } from '../features/timers/use-response-timers';
import { useSharedStyles } from '../styles/shared';
import { useT } from '../../lib/i18n';

// App shell. `Index` decides which auth state we're in; once someone is signed in and
// onboarded, `MainApp` takes over. MainApp is keyed by user id, so signing out and
// signing in as someone else (or creating a new account) always starts from clean state
// instead of inheriting the previous account's profile, interests and matches.
export default function Index() {
  const shared = useSharedStyles();
  const t = useT();
  const local = useLocalStyles();
  const {
    session,
    authLoading,
    recovering,
    setRecovering,
    onboarded,
    setOnboarded,
    employerStatus,
    setEmployerStatus,
    retry,
  } = useAuthSession();

  // A guest has an anonymous session (so they can look through the real deck) but is not
  // signed in: they stay in the welcome / guest flow until they make or log into an account.
  const isGuest = !session || session.user.is_anonymous;

  if (authLoading || (!isGuest && onboarded === null)) {
    return <LoadingScreen onRetry={retry} />;
  }

  if (!session || session.user.is_anonymous) {
    return <GuestFlow session={session} setRecovering={setRecovering} />;
  }

  if (recovering) {
    return <ResetPasswordScreen onDone={() => setRecovering(false)} />;
  }

  // An employer applies, then waits to be approved: until then this is all they see.
  if (employerStatus && employerStatus !== 'approved') {
    return <EmployerFlow key={session.user.id} session={session} onStatus={setEmployerStatus} />;
  }

  if (!onboarded) {
    return (
      <OnboardingScreen
        session={session}
        onComplete={async () => {
          // New accounts get offered the tour once, when they land in the app.
          await markTutorialOffer(session.user.id);
          setOnboarded(true);
        }}
        // Leaving setup signs out, which returns to the login screen. The account and
        // its (unfinished) profile are kept, so signing back in resumes setup.
        onBackToLogin={() => supabase.auth.signOut()}
      />
    );
  }

  return <MainApp key={session.user.id} session={session} />;
}

// Wires the feature hooks together. Each feature owns its data in a use-*.ts hook;
// this only connects them.
function MainApp({ session }: { session: Session }) {
  const shared = useSharedStyles();
  const t = useT();
  const local = useLocalStyles();
  const desktop = useIsDesktop();
  const [activeTab, setActiveTab] = useState<TabKey>('discover');
  const [editingProfile, setEditingProfile] = useState(false);
  const [managingPositions, setManagingPositions] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [reviewingReports, setReviewingReports] = useState(false);
  const [adminOverview, setAdminOverview] = useState(false);
  // Which sub-tab each screen is on. They live here (not in the screens) so switching to
  // another tab and back puts you where you were.
  const [interestsSub, setInterestsSub] = useState<'sent' | 'received'>('received');
  const [messagesView, setMessagesView] = useState<'active' | 'archived'>('active');

  // The first-run tour: offered once to new accounts, replayable from Profile > Settings.
  const tutorial = useTutorial(session.user.id);

  // Whose full card is open (from Interests or Messages). A received interest also
  // carries Accept / Decline.
  // Who the report / block sheet is open for.
  const [safetyTarget, setSafetyTarget] = useState<SafetyTarget | null>(null);
  const [profileView, setProfileView] = useState<{
    userId: string;
    positionId?: string | null;
    received?: InterestRow;
  } | null>(null);

  const { myProfile, fetchMyProfile } = useMyProfile(session, true);
  // Optional email verification: opened from Profile, or from Discover when out of interests.
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [emailVerifiedTick, setEmailVerifiedTick] = useState(0);
  const [professionFilter, setProfessionFilter] = useState<string | null>(null);

  // The hooks below depend on each other's refetchers; the callbacks are only
  // invoked later (never during render), so referencing later consts is safe.
  const interests = useInterests(
    session,
    true,
    {
      onAccepted: () => matches.fetchMatches(),
      onWithdrawn: () => discover.fetchDiscoverCards(),
    },
    !!myProfile?.is_recruiter,
    interestCap(myProfile)
  );
  const matches = useMatches(
    session,
    true,
    () => interests.fetchInterests(),
    !!myProfile?.is_recruiter
  );
  const discover = useDiscover(
    session,
    myProfile,
    interests.interestsRemaining,
    interests.sendInterest,
    professionFilter
  );
  const swipe = useSwipeDeck(
    discover.topCard?.id,
    interests.interestsRemaining,
    discover.removeTopCard,
    discover.expandTopCard,
    // Out of interests while the limit is the low one: offer the way to raise it.
    canUnlockMore(myProfile)
      ? () =>
          Alert.alert(
            t('discover.outTitle'),
            t('verifyEmail.outBody', { max: MAX_INTERESTS_FULL }),
            [
              { text: t('common.cancel'), style: 'cancel' },
              { text: t('verifyEmail.verify'), onPress: () => setVerifyingEmail(true) },
            ]
          )
      : undefined
  );

  // Congratulates you (once) when a reviewer approves one of your credentials.
  const credentialCongrats = useCredentialCongrats({
    userId: session.user.id,
    onApproved: () => fetchMyProfile(),
  });
  const credentialModal = (
    <CredentialCongratsModal
      fresh={credentialCongrats.fresh}
      // (Email and phone only: finding the credential itself must not change the wording.)
      unlocksInterests={
        !!myProfile &&
        !myProfile.is_recruiter &&
        !myProfile.email_verified_at &&
        !myProfile.phone_verified_at
      }
      onClose={credentialCongrats.dismiss}
    />
  );

  // A newly approved employer is told they can post jobs, with a quick walk-through.
  const employerWelcome = useEmployerWelcome({
    userId: session.user.id,
    isRecruiter: !!myProfile?.is_recruiter,
    blocked: tutorial.stage !== 'idle' || verifying || managingPositions,
  });

  // Keeps the language of alert emails the same as the app's.
  useNotifyLanguage(session.user.id, !!myProfile);

  // Web only: once the tour and any welcome popup are out of the way, suggests adding the app
  // to the home screen (once per account on this device).
  const installNudge = useInstallNudge({
    userId: session.user.id,
    blocked:
      !tutorial.ready ||
      tutorial.stage !== 'idle' ||
      employerWelcome.visible ||
      !!credentialCongrats.fresh ||
      verifying ||
      managingPositions ||
      !!profileView,
  });

  // Tells you (once) when someone declines an interest you sent, and why.
  useDeclineNotices({
    sentInterests: interests.sentInterests,
    loaded: interests.interestsLoaded,
    userId: session.user.id,
    onView: () => {
      matches.setSelectedMatch(null);
      setInterestsSub('sent');
      setActiveTab('interests');
    },
  });

  // Tells you (once) when a position you were waiting on closes and your interest is returned.
  useClosedPositionNotices({
    sentInterests: interests.sentInterests,
    loaded: interests.interestsLoaded,
    userId: session.user.id,
  });

  // Tells you when someone asks to change a chat's reply time, and how your own requests turned out.
  useReplyWindowNotices({
    requests: matches.replyRequests,
    matches: matches.matches,
    loaded: matches.matchesLoaded,
    userId: session.user.id,
    onOpenChat: (matchId) => {
      const match = matches.matches.find((m) => m.id === matchId);
      if (!match) return;
      setActiveTab('messages');
      matches.setSelectedMatch(match);
    },
  });

  // Reminds recruiters to extend or confirm a position as its close date approaches.
  usePositionReminders({
    session,
    enabled: !!myProfile?.is_recruiter,
    onOpenPositions: () => setManagingPositions(true),
  });

  // Reply timers: tracks everything waiting on your answer and alerts when a limit
  // is reached. Never closes or blocks anything.
  useResponseTimers({
    receivedInterests: interests.receivedInterests,
    matches: matches.activeMatches,
    convoMeta: matches.convoMeta,
    openChatId: activeTab === 'messages' ? (matches.selectedMatch?.id ?? null) : null,
    refresh: () => {
      interests.fetchInterests({ silent: true });
      matches.fetchMatches({ silent: true });
    },
    onOpenInterests: () => {
      matches.setSelectedMatch(null);
      setInterestsSub('received');
      setActiveTab('interests');
    },
    onOpenChat: (matchId) => {
      const match = matches.matches.find((m) => m.id === matchId);
      if (!match) return;
      setActiveTab('messages');
      matches.setSelectedMatch(match);
    },
  });

  const tutorSteps = tourSteps(!!myProfile?.is_recruiter, interestCap(myProfile));

  if (editingProfile) {
    return (
      <OnboardingScreen
        session={session}
        onComplete={() => {
          setEditingProfile(false);
          fetchMyProfile();
        }}
        onCancel={() => setEditingProfile(false)}
      />
    );
  }

  // Full-page sub-screens keep the sidebar on desktop (their own back arrow still works).
  const subScreen = (node: ReactNode) =>
    desktop ? (
      <View style={[local.root, local.rootRow]}>
        <TabBar
          variant="side"
          activeTab={activeTab}
          onTabPress={(tab) => {
            setVerifying(false);
            setReviewing(false);
            setManagingPositions(false);
            setActiveTab(tab);
          }}
          unseenReceivedCount={interests.unseenReceivedCount}
          unreadMessagesCount={matches.unreadTotal}
        />
        <View style={[local.container, local.containerDesktop]}>{node}</View>
        {credentialModal}
      </View>
    ) : (
      <View style={local.root}>
        {node}
        {credentialModal}
      </View>
    );

  if (verifying) {
    return subScreen(
      <VerificationScreen
        session={session}
        isRecruiter={!!myProfile?.is_recruiter}
        onBack={() => setVerifying(false)}
        onEmailVerified={() => {
          fetchMyProfile();
          setEmailVerifiedTick((n) => n + 1);
        }}
      />
    );
  }

  if (reviewing) {
    return subScreen(<ReviewVerificationsScreen onBack={() => setReviewing(false)} />);
  }

  if (reviewingReports) {
    return subScreen(<ReviewReportsScreen onBack={() => setReviewingReports(false)} />);
  }

  if (adminOverview) {
    return subScreen(<AdminOverviewScreen onBack={() => setAdminOverview(false)} />);
  }

  if (managingPositions) {
    return subScreen(
      <PositionsScreen session={session} onBack={() => setManagingPositions(false)} />
    );
  }

  if (myProfile === null) {
    return <LoadingScreen onRetry={fetchMyProfile} />;
  }

  return (
    <GestureHandlerRootView style={[local.root, desktop && local.rootRow]}>
      {/* On wide web windows navigation is a sidebar, like a desktop app. */}
      {desktop && (
        <TabBar
          variant="side"
          activeTab={activeTab}
          onTabPress={(tab) => {
            matches.setSelectedMatch(null);
            setActiveTab(tab);
          }}
          unseenReceivedCount={interests.unseenReceivedCount}
          unreadMessagesCount={matches.unreadTotal}
        />
      )}
      {/* The tab bar handles the bottom inset; chat hides it, so then we do. */}
      <SafeAreaView
        style={[local.container, desktop && local.containerDesktop]}
        edges={matches.selectedMatch ? ['top', 'bottom'] : ['top']}
        role="main"
      >
        {activeTab === 'discover' && (
          <DiscoverScreen
            cards={discover.discoverCards}
            topCard={discover.topCard}
            cardStyle={swipe.cardStyle}
            nextCardStyle={swipe.nextCardStyle}
            passStyle={swipe.passStyle}
            interestedStyle={swipe.interestedStyle}
            gesture={swipe.gesture}
            buttonSwipe={swipe.buttonSwipe}
            expandedCardId={discover.expandedCardId}
            onCollapse={discover.collapseCard}
            onExpand={discover.expandTopCard}
            onRefresh={discover.fetchDiscoverCards}
            interestsRemaining={interests.interestsRemaining}
            isRecruiter={!!myProfile?.is_recruiter}
            me={myProfile}
            onVerifyEmail={() => setVerifyingEmail(true)}
            loading={discover.discoverLoading}
            professionFilter={professionFilter}
            onProfessionFilter={setProfessionFilter}
            onSafety={(card) =>
              setSafetyTarget({ userId: card.id, name: card.name || card.company_name || '' })
            }
          />
        )}

        {activeTab === 'interests' && (
          <InterestsScreen
            subTab={interestsSub}
            onSubTabChange={setInterestsSub}
            sentInterests={interests.visibleSentInterests}
            receivedInterests={interests.receivedInterests}
            onViewProfile={(interest, direction) =>
              direction === 'received'
                ? setProfileView({
                    userId: interest.from_user,
                    positionId: interest.position?.id ?? interest.position_id,
                    received: interest,
                  })
                : setProfileView({
                    userId: interest.to_user,
                    positionId: interest.position?.id ?? interest.position_id,
                  })
            }
            onWithdraw={interests.withdrawInterest}
            onRemoveDeclined={interests.removeDeclinedInterest}
            onRefresh={() => Promise.all([interests.fetchInterests(), matches.fetchMatches()])}
            interestsRemaining={interests.interestsRemaining}
            interestsMax={interests.interestCap}
          />
        )}
        {activeTab === 'messages' &&
          (matches.selectedMatch ? (
            <ChatScreen
              match={matches.selectedMatch}
              userId={session.user.id}
              onClose={() => matches.requestClose(matches.selectedMatch)}
              onDelete={() => matches.deleteArchived(matches.selectedMatch!)}
              onViewProfile={() =>
                setProfileView({
                  userId: matches.selectedMatch!.otherUserId,
                  positionId: matches.selectedMatch!.positionId,
                })
              }
              onSafety={() =>
                setSafetyTarget({
                  userId: matches.selectedMatch!.otherUserId,
                  name: matches.selectedMatch!.name,
                  interestId: matches.selectedMatch!.id,
                })
              }
              replyRequest={matches.replyRequests.find(
                (r) => r.interestId === matches.selectedMatch!.id && r.status === 'pending'
              )}
              onRequestWindow={(hours) => matches.requestReplyWindow(matches.selectedMatch!, hours)}
              onRespondWindow={(accept) => {
                const req = matches.replyRequests.find(
                  (r) => r.interestId === matches.selectedMatch!.id && r.status === 'pending'
                );
                if (req) matches.respondReplyWindow(req, accept);
              }}
              onBack={() => {
                matches.setSelectedMatch(null);
                matches.fetchMatches();
              }}
            />
          ) : (
            <MessagesScreen
              view={messagesView}
              onViewChange={setMessagesView}
              active={matches.activeMatches}
              archived={matches.archivedMatches}
              meta={matches.convoMeta}
              onMatchPress={matches.setSelectedMatch}
              onViewProfile={(m) =>
                setProfileView({
                  userId: m.otherUserId,
                  positionId: m.positionId,
                })
              }
              onRefresh={matches.fetchMatches}
            />
          ))}
        {activeTab === 'profile' && (
          <ProfileScreen
            session={session}
            onEditProfile={() => setEditingProfile(true)}
            onManagePositions={() => setManagingPositions(true)}
            onVerification={() => setVerifying(true)}
            onReviewVerifications={() => setReviewing(true)}
            onReviewReports={() => setReviewingReports(true)}
            onAdminOverview={() => setAdminOverview(true)}
            onBlockedChanged={() => discover.fetchDiscoverCards()}
            emailVerifiedTick={emailVerifiedTick}
            onReplayTutorial={() => {
              matches.setSelectedMatch(null);
              setActiveTab('discover');
              tutorial.start();
            }}
          />
        )}
      </SafeAreaView>
      {!desktop && !matches.selectedMatch && (
        <TabBar
          activeTab={activeTab}
          onTabPress={setActiveTab}
          unseenReceivedCount={interests.unseenReceivedCount}
          unreadMessagesCount={matches.unreadTotal}
        />
      )}

      <EmployerWelcomeModal
        visible={employerWelcome.visible}
        onClose={employerWelcome.dismiss}
        onPostJob={() => {
          matches.setSelectedMatch(null);
          setManagingPositions(true);
        }}
      />

      {credentialModal}

      <InstallNudgeModal
        visible={installNudge.visible}
        mode={installNudge.mode}
        onAdd={installNudge.add}
        onClose={installNudge.dismiss}
      />

      <VerifyEmailModal
        visible={verifyingEmail}
        email={session.user.email ?? ''}
        unlocksInterests={canUnlockMore(myProfile)}
        onClose={() => setVerifyingEmail(false)}
        onVerified={() => {
          fetchMyProfile();
          setEmailVerifiedTick((n) => n + 1);
        }}
      />

      <TutorialOverlay
        stage={tutorial.stage}
        steps={tutorSteps}
        step={tutorial.step}
        onStart={tutorial.start}
        onStep={(i) => {
          tutorial.setStep(i);
          const tab = tutorSteps[i]?.tab;
          if (tab) {
            matches.setSelectedMatch(null);
            setActiveTab(tab);
          }
        }}
        onClose={() => {
          tutorial.close();
          setActiveTab('discover');
        }}
      />

      <ProfileDetailModal
        userId={profileView?.userId ?? null}
        positionId={profileView?.positionId}
        me={myProfile}
        onClose={() => setProfileView(null)}
        onSafety={(userId, name) => {
          // One popup at a time (stacked popups are unreliable on phones).
          setProfileView(null);
          setSafetyTarget({ userId, name });
        }}
        footer={
          profileView?.received ? (
            <>
              <Pressable
                style={[local.footerButton, local.declineButton]}
                onPress={() => {
                  const interest = profileView.received!;
                  setProfileView(null);
                  interests.requestDecline(interest);
                }}
              >
                <Text style={local.declineText}>{t('interests.decline')}</Text>
              </Pressable>
              <Pressable
                style={[local.footerButton, local.acceptButton]}
                onPress={() => {
                  const interest = profileView.received!;
                  setProfileView(null);
                  interests.acceptInterest(interest.id);
                }}
              >
                <Text style={local.acceptText}>{t('interests.accept')}</Text>
              </Pressable>
            </>
          ) : null
        }
      />

      <SafetyHost
        target={safetyTarget}
        onClose={() => setSafetyTarget(null)}
        onDone={() => {
          // They're gone from every list now: leave their chat and reload what's on screen.
          setProfileView(null);
          matches.setSelectedMatch(null);
          interests.fetchInterests({ silent: true });
          matches.fetchMatches({ silent: true });
          discover.fetchDiscoverCards();
        }}
      />

      <DeclineModal
        visible={!!interests.decliningInterest}
        name={interests.decliningInterest?.from_profile?.name ?? t('app.thisPerson')}
        reasons={reasonsFor(interests.declineAsRecruiter)}
        onCancel={interests.cancelDecline}
        onSubmit={interests.declineInterest}
      />

      <CloseChatModal
        visible={!!matches.closingMatch}
        name={matches.closingMatch?.name ?? t('app.thisPerson')}
        reasons={closeReasonsFor(!!myProfile?.is_recruiter)}
        onCancel={matches.cancelClose}
        onSubmit={matches.closeChat}
      />

      <PositionPickerModal
        visible={!!discover.pendingInterestTarget}
        positions={discover.pendingInterestTarget?.positions ?? []}
        onSubmit={discover.handlePositionSubmit}
        onCancel={discover.clearPendingInterestTarget}
      />
    </GestureHandlerRootView>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        root: {
          flex: 1,
          backgroundColor: c.bg,
        },

        rootRow: {
          flexDirection: 'row',
        },

        container: {
          flex: 1,
        },

        // Wide windows: one centred column for header, lists, chat and cards alike.
        containerDesktop: {
          maxWidth: 900,
          marginHorizontal: 'auto',
        },

        footerButton: {
          flex: 1,
          paddingVertical: 14,
          borderRadius: 14,
          alignItems: 'center',
        },

        declineButton: {
          borderWidth: 1,
          borderColor: c.danger,
        },

        declineText: {
          fontSize: 15,
          fontWeight: '700',
          color: c.danger,
        },

        acceptButton: {
          backgroundColor: c.accent,
        },

        acceptText: {
          fontSize: 15,
          fontWeight: '700',
          color: c.onAccent,
        },

        authLoadingContainer: {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: c.bg,
        },
      }),
    [c]
  );
}
