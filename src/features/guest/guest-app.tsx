import { Session } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react-native';
import { LayoutAnimation, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../../../lib/app-theme';
import { useT } from '../../../lib/i18n';
import { TabBar, TabKey } from '../../components/tab-bar';
import { useIsDesktop } from '../../hooks/use-desktop';
import { DiscoverScreen } from '../discover/discover-screen';
import { useDiscover } from '../discover/use-discover';
import { useSwipeDeck } from '../discover/use-swipe-deck';
import { demoDeck, isDemoCard } from './demo-cards';
import { lockProfile } from './locked-card';
import { GuestHint } from './guest-hint';
import { GuestWall, WallReason } from './guest-wall';
import type { GuestRole } from './side-screen';

// Set once the tutorial has been finished or skipped, so a guest who comes back doesn't see it again.
const TUTORIAL_KEY = 'bulletin.guest.tutorial';
const TOTAL_STEPS = 4;
const noop = () => {};

// A guest: browses Discover without an account. The tutorial uses made-up practice profiles;
// after it, the real deck shows, where passing is free but liking, chatting and everything else
// asks for an account.
export function GuestApp({
  role,
  session,
  onCreateAccount,
  onLogIn,
  approval = false,
  onBack,
}: {
  role: GuestRole;
  // The guest's anonymous session (null if it couldn't be started: then only the practice
  // profiles are shown).
  session: Session | null;
  onCreateAccount: () => void;
  onLogIn: () => void;
  // An employer waiting to be approved is looking around: same blurred deck, no tutorial, and
  // "create an account" becomes "see my application".
  approval?: boolean;
  // Back to the welcome screen (guests only).
  onBack?: () => void;
}) {
  const t = useT();
  const c = useTheme().colors;
  const local = useLocalStyles();
  const desktop = useIsDesktop();
  const viewerIsRecruiter = role === 'recruiter';

  // Practice profiles still to go through (null until we know whether the tutorial was done).
  const [demoLeft, setDemoLeft] = useState<any[] | null>(null);
  const [tutorialOn, setTutorialOn] = useState(false);
  // Step 4 (first real card) and the hints with a button can be closed without swiping.
  const [hintClosed, setHintClosed] = useState(false);
  const [wall, setWall] = useState<WallReason | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [swipedRightInDemo, setSwipedRightInDemo] = useState(false);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(TUTORIAL_KEY)
      .catch(() => null)
      .then((value) => {
        if (!alive) return;
        const done = approval || value === 'done';
        setTutorialOn(!done);
        setDemoLeft(done ? [] : demoDeck(role));
      });
    return () => {
      alive = false;
    };
  }, [role]);

  // The real people (the signed-in guest's deck). Liking is never possible from here.
  const guestProfile = useMemo(
    () =>
      session
        ? ({
            id: session.user.id,
            name: null,
            username: null,
            avatar_url: null,
            is_recruiter: viewerIsRecruiter,
            // Not a real certification: just keeps "heads up: needs EPA 608" notes off the cards.
            epa_608_types: ['I', 'II', 'III'],
            trade_start_year: new Date().getFullYear() - 10,
          } as any)
        : null,
    [session?.user.id, viewerIsRecruiter]
  );
  const discover = useDiscover(session, guestProfile, 0, noop);
  // Real people are blurred (and stripped down) until the guest makes an account.
  const realCards = useMemo(
    () => discover.discoverCards.map((card: any) => lockProfile(card)),
    [discover.discoverCards]
  );

  // "Loading" until the real deck has been asked for and answered (or we give up waiting).
  const [sawFetch, setSawFetch] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    if (discover.discoverLoading) setSawFetch(true);
  }, [discover.discoverLoading]);
  useEffect(() => {
    const id = setTimeout(() => setGaveUp(true), 8000);
    return () => clearTimeout(id);
  }, []);
  const deckLoading = !!session && !gaveUp && (!sawFetch || discover.discoverLoading);

  const cards = [...(demoLeft ?? []), ...realCards];
  const topCard = cards[0];
  const topIsDemo = isDemoCard(topCard);

  const finishTutorial = () => {
    setTutorialOn(false);
    setDemoLeft([]);
    AsyncStorage.setItem(TUTORIAL_KEY, 'done').catch(() => {});
  };

  // Which tutorial step is on screen: 0-2 are the practice cards, 3 is the first real card.
  const demoCount = demoDeck(role).length;
  const step = !tutorialOn
    ? -1
    : topIsDemo
      ? demoCount - (demoLeft?.length ?? 0)
      : topCard
        ? demoCount
        : -1;

  useEffect(() => {
    setHintClosed(false);
  }, [step]);

  const onSwiped = (direction: number) => {
    setExpandedId(null);
    if (topIsDemo) {
      setSwipedRightInDemo(direction > 0);
      const left = (demoLeft ?? []).slice(1);
      setDemoLeft(left);
      // Practice is over: straight to the real people, or done if there are none to show.
      if (left.length === 0 && realCards.length === 0) finishTutorial();
      return;
    }
    discover.removeTopCard(direction);
    if (step === demoCount) finishTutorial();
  };

  const expandTop = () => {
    if (!topCard) return;
    // A blurred profile can't be opened; ask for the account instead.
    if (topCard.locked) {
      setWall('unlock');
      return;
    }
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedId(topCard.id);
  };
  const collapse = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedId(null);
  };

  const swipe = useSwipeDeck(
    topCard?.id,
    // The practice cards can be liked (it just moves on); real ones can't without an account.
    topIsDemo ? 1 : 0,
    onSwiped,
    expandTop,
    () => {
      // They've seen the tutorial's last step by the time they try to like a real person.
      if (step === demoCount) finishTutorial();
      setWall('like');
    }
  );

  // "Tutorial" button: back to the first practice card.
  const replay = () => {
    setExpandedId(null);
    setSwipedRightInDemo(false);
    setHintClosed(false);
    setTutorialOn(true);
    setDemoLeft(demoDeck(role));
  };

  const goTab = (tab: TabKey) => {
    if (tab !== 'discover') setWall(tab);
  };

  // Steps 1 and 2 sit above the card (you act on the card); steps 3 and 4 are things to read,
  // so they pop up over the screen.
  const hintProps = {
    step,
    total: TOTAL_STEPS,
    onSkip: finishTutorial,
    onPrimary: step === 2 ? () => setHintClosed(true) : step === 3 ? finishTutorial : undefined,
    primaryLabel: step === 2 ? t('guest.next') : t('guest.start'),
    note: swipedRightInDemo && step === 1 ? t('guest.demoLike') : undefined,
  };
  // The two tips over the card can be hidden, to read the card underneath.
  const inlineHint =
    (step === 0 || step === 1) && !hintClosed ? (
      <GuestHint {...hintProps} onClose={() => setHintClosed(true)} />
    ) : null;
  const popupHint = (step === 2 || step === 3) && !hintClosed;

  const tabs = (variant: 'bottom' | 'side') => (
    <TabBar
      variant={variant}
      activeTab="discover"
      onTabPress={goTab}
      unseenReceivedCount={0}
      unreadMessagesCount={0}
    />
  );

  return (
    <GestureHandlerRootView style={[local.root, desktop && local.rootRow]}>
      {desktop && tabs('side')}
      <SafeAreaView style={[local.container, desktop && local.containerDesktop]} edges={['top']}>
        {(approval || onBack) && (
          <Pressable
            style={local.approvalBar}
            onPress={approval ? onCreateAccount : onBack}
            accessibilityRole="button"
          >
            <ArrowLeft size={18} color={c.text} strokeWidth={2.4} />
            <Text style={local.approvalText}>
              {approval ? t('emp.wall.button') : t('guest.home')}
            </Text>
          </Pressable>
        )}
        <DiscoverScreen
          cards={cards}
          topCard={topCard}
          cardStyle={swipe.cardStyle}
          nextCardStyle={swipe.nextCardStyle}
          passStyle={swipe.passStyle}
          interestedStyle={swipe.interestedStyle}
          gesture={swipe.gesture}
          buttonSwipe={swipe.buttonSwipe}
          expandedCardId={expandedId}
          onCollapse={collapse}
          onRefresh={session ? discover.fetchDiscoverCards : noop}
          interestsRemaining={0}
          isRecruiter={viewerIsRecruiter}
          me={guestProfile ?? { epa_608_types: ['I', 'II', 'III'], trade_start_year: 2015 }}
          loading={demoLeft === null || (!topCard && deckLoading)}
          guest={{ onCreateAccount, onReplayTutorial: replay, approval }}
          overlay={inlineHint}
        />
      </SafeAreaView>
      {!desktop && tabs('bottom')}

      <Modal visible={popupHint} transparent animationType="fade" onRequestClose={finishTutorial}>
        <View style={local.popupOverlay}>
          <View style={local.popup}>
            <GuestHint {...hintProps} />
          </View>
        </View>
      </Modal>

      <GuestWall
        reason={wall}
        onCreate={() => {
          setWall(null);
          onCreateAccount();
        }}
        onLogIn={() => {
          setWall(null);
          onLogIn();
        }}
        onClose={() => setWall(null)}
        approval={approval}
      />
    </GestureHandlerRootView>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        root: { flex: 1, backgroundColor: c.bg },
        rootRow: { flexDirection: 'row' },
        container: { flex: 1 },
        containerDesktop: { maxWidth: 900, marginHorizontal: 'auto' },
        popupOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center' },
        popup: { width: '100%', maxWidth: 480, alignSelf: 'center' },
        approvalBar: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingHorizontal: 20,
          paddingVertical: 12,
        },
        approvalText: { fontSize: 15, fontWeight: '700', color: c.text },
      }),
    [c]
  );
}
