import { Check, CircleHelp, Handshake, X } from 'lucide-react-native';
import { ReactNode, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import { useTheme } from '../../../lib/app-theme';
import { CARD_MAX_WIDTH } from '../../constants/app';
import { canUnlockMore, interestCap } from '../../../lib/email-verification';
import { RefreshableEmpty } from '../../components/refreshable-empty';
import { CardHeightProvider, useIsCompact } from '../../hooks/use-compact';
import { useRefreshControl } from '../../hooks/use-refresh-control';
import { useSharedStyles } from '../../styles/shared';
import { RecruiterCardContent } from './recruiter-card';
import { WorkerCardContent } from './worker-card';
import { LockedCard } from '../guest/locked-card';
import { useT } from '../../../lib/i18n';
import { PROFESSIONS, professionLabel } from '../../../lib/trades';

export function DiscoverScreen({
  cards,
  topCard,
  cardStyle,
  nextCardStyle,
  passStyle,
  interestedStyle,
  gesture,
  buttonSwipe,
  expandedCardId,
  onCollapse,
  onExpand,
  onRefresh,
  interestsRemaining,
  isRecruiter,
  me,
  loading,
  guest,
  overlay,
  professionFilter,
  onProfessionFilter,
  onSafety,
  onVerifyEmail,
}: {
  cards: any[];
  topCard: any | undefined;
  cardStyle: any;
  // The card under the top one (it scales up as the top card leaves).
  nextCardStyle: any;
  passStyle: any;
  interestedStyle: any;
  gesture: any;
  buttonSwipe: (direction: number) => void;
  expandedCardId: string | null;
  onCollapse: () => void;
  onExpand?: () => void;
  // Reloads the deck. Also drives pull-to-refresh on the empty state.
  onRefresh: () => Promise<unknown> | void;
  interestsRemaining: number;
  isRecruiter: boolean;
  me: any;
  loading: boolean;
  // Guest mode: no interest counter, a "preview" subtitle, and an empty state that asks for an
  // account instead of offering a refresh.
  guest?: { onCreateAccount: () => void; onReplayTutorial: () => void; approval?: boolean };
  // Floats over the bottom of the cards (the guest tutorial's speech bubble), so the cards
  // keep their full size.
  overlay?: ReactNode;
  // Narrow the deck to one trade (null = all trades).
  professionFilter?: string | null;
  onProfessionFilter?: (value: string | null) => void;
  // Report or block the person on a card (not offered to guests).
  onSafety?: (card: any) => void;
  // Opens email verification (shown in the interests info when it would raise the limit).
  onVerifyEmail?: () => void;
}) {
  const c = useTheme().colors;
  const shared = useSharedStyles();
  const t = useT();
  const compact = useIsCompact();
  const refreshControl = useRefreshControl(onRefresh);
  const [infoOpen, setInfoOpen] = useState(false);
  // How tall the deck really is on this screen (the cards are 96% of it).
  const [deckHeight, setDeckHeight] = useState(0);
  const cardHeight = Math.round(deckHeight * 0.96);
  const { width } = useWindowDimensions();
  const local = useLocalStyles(Math.min(width - 36, CARD_MAX_WIDTH), compact);

  // The inside of a card. Only the top one is interactive (it can expand).
  const content = (card: any, top = false) =>
    isRecruiter ? (
      <WorkerCardContent
        candidate={card}
        simple={!!guest}
        expanded={top && expandedCardId === card.id}
        onCollapse={top ? onCollapse : undefined}
        onExpand={top ? onExpand : undefined}
        onSafety={top && onSafety ? () => onSafety(card) : undefined}
      />
    ) : (
      <RecruiterCardContent
        recruiter={card}
        me={me}
        simple={!!guest}
        expanded={top && expandedCardId === card.id}
        onCollapse={top ? onCollapse : undefined}
        onExpand={top ? onExpand : undefined}
        onSafety={top && onSafety ? () => onSafety(card) : undefined}
      />
    );

  return (
    <>
      {/* Header */}
      <View style={local.header}>
        <View style={local.headerTop}>
          <View>
            <Text style={shared.logo}>bulletin.</Text>
            {!compact && (
              <Text style={shared.subtitle}>
                {guest
                  ? t('guest.subtitle')
                  : isRecruiter
                    ? t('discover.findHire')
                    : t('discover.findJob')}
              </Text>
            )}
          </View>

          {guest?.approval ? null : guest ? (
            <Pressable
              style={local.interestCounter}
              onPress={guest.onReplayTutorial}
              accessibilityRole="button"
            >
              <CircleHelp size={14} color={c.text} strokeWidth={2.4} />
              <Text style={local.interestCounterText}>{t('guest.replay')}</Text>
            </Pressable>
          ) : (
            <Pressable
              style={local.interestCounter}
              onPress={() => setInfoOpen((open) => !open)}
              accessibilityRole="button"
              accessibilityLabel={t('discover.infoLabel', { left: interestsRemaining })}
            >
              <Handshake size={14} color={c.text} strokeWidth={2.4} />
              <Text style={local.interestCounterText}>{interestsRemaining}</Text>
            </Pressable>
          )}
        </View>
        {!guest && (
          <Modal
            visible={infoOpen}
            transparent
            animationType="fade"
            onRequestClose={() => setInfoOpen(false)}
          >
            <Pressable style={local.infoOverlay} onPress={() => setInfoOpen(false)}>
              {/* The inner Pressable swallows taps so only the dim area closes it. */}
              <Pressable style={local.infoCard} onPress={() => {}}>
                <View style={local.infoIcon}>
                  <Handshake size={22} color={c.text} strokeWidth={2.2} />
                </View>
                <Text style={local.infoTitle}>{t('discover.infoTitle')}</Text>
                <Text style={local.infoBody}>{t('discover.infoBody')}</Text>
                <Text style={local.infoBody}>
                  {t('discover.infoSlots', { left: interestsRemaining, max: interestCap(me) })}
                </Text>
                {onVerifyEmail && canUnlockMore(me) ? (
                  <Text style={local.infoBody}>
                    {t('verifyEmail.infoMore', { max: interestCap({ email_verified_at: 'x' }) })}
                  </Text>
                ) : null}
                {onVerifyEmail && canUnlockMore(me) ? (
                  <Pressable
                    style={local.infoButton}
                    onPress={() => {
                      setInfoOpen(false);
                      onVerifyEmail();
                    }}
                    accessibilityRole="button"
                  >
                    <Text style={local.infoButtonText}>{t('verifyEmail.verify')}</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  style={local.infoButton}
                  onPress={() => setInfoOpen(false)}
                  accessibilityRole="button"
                >
                  <Text style={local.infoButtonText}>{t('discover.infoClose')}</Text>
                </Pressable>
              </Pressable>
            </Pressable>
          </Modal>
        )}
        {!guest && onProfessionFilter && (
          <View style={local.filterRow} accessibilityRole="tablist">
            {[null, ...PROFESSIONS].map((p) => {
              const active = (professionFilter ?? null) === p;
              return (
                <Pressable
                  key={p ?? 'all'}
                  style={[local.filterChip, active && local.filterChipActive]}
                  onPress={() => onProfessionFilter(p)}
                  hitSlop={{ top: 5, bottom: 5, left: 2, right: 2 }}
                  accessibilityRole="tab"
                  aria-selected={active}
                >
                  <Text style={[local.filterChipText, active && local.filterChipTextActive]}>
                    {p ? professionLabel(p) : t('discover.allTrades')}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      {/* Deck */}
      <View
        style={local.deck}
        onLayout={(e) => setDeckHeight(Math.round(e.nativeEvent.layout.height))}
      >
        <CardHeightProvider value={cardHeight}>
          {topCard ? (
            <>
              {cards
                .slice(0, 3)
                .reverse()
                .map((card, index, visibleCards) => {
                  const isTop = index === visibleCards.length - 1;

                  /*
                   * Background cards are real cards, but completely static.
                   */
                  if (!isTop) {
                    return (
                      <Animated.View
                        key={card.id}
                        pointerEvents="none"
                        style={[
                          local.card,
                          // The card right under the top one grows into place as that one leaves.
                          index === visibleCards.length - 2 ? nextCardStyle : null,
                        ]}
                      >
                        {guest && card.locked ? (
                          <LockedCard onUnlock={guest.onCreateAccount} approval={guest.approval}>
                            {content(card)}
                          </LockedCard>
                        ) : (
                          content(card)
                        )}
                      </Animated.View>
                    );
                  }

                  /*
                   * Only the top card participates in gestures/animation.
                   */
                  return (
                    <GestureDetector key={card.id} gesture={gesture}>
                      <Animated.View style={[local.card, cardStyle]}>
                        {/* Pass badge */}
                        <Animated.View style={[local.swipeBadge, local.passBadge, passStyle]}>
                          <Text style={local.passText}>{t('discover.pass')}</Text>
                        </Animated.View>

                        {/* Interested badge */}
                        <Animated.View
                          style={[local.swipeBadge, local.interestedBadge, interestedStyle]}
                        >
                          <Text style={local.interestedText}>{t('discover.interested')}</Text>
                        </Animated.View>

                        {guest && card.locked ? (
                          <LockedCard onUnlock={guest.onCreateAccount} approval={guest.approval}>
                            {content(card)}
                          </LockedCard>
                        ) : (
                          content(card, true)
                        )}
                      </Animated.View>
                    </GestureDetector>
                  );
                })}
            </>
          ) : (
            <RefreshableEmpty refreshControl={refreshControl}>
              <View style={shared.emptyState}>
                <Text style={shared.emptyTitle}>
                  {loading
                    ? t('common.loading')
                    : guest
                      ? t('guest.emptyTitle')
                      : t('discover.caughtUp')}
                </Text>

                {!loading && (
                  <Text style={shared.emptySubtitle}>
                    {guest
                      ? guest.approval
                        ? t('emp.empty')
                        : isRecruiter
                          ? t('guest.emptyRecruiter')
                          : t('guest.emptySeeker')
                      : isRecruiter
                        ? t('discover.noCandidates')
                        : t('discover.noPositions')}
                  </Text>
                )}

                <Pressable
                  style={shared.refreshButton}
                  onPress={guest && !loading ? guest.onCreateAccount : onRefresh}
                >
                  <Text style={shared.refreshText}>
                    {guest && !loading
                      ? guest.approval
                        ? t('emp.wall.button')
                        : t('guest.createFree')
                      : t('common.refresh')}
                  </Text>
                </Pressable>

                {guest && !guest.approval && !loading && (
                  <Pressable
                    style={{ marginTop: 14 }}
                    onPress={guest.onReplayTutorial}
                    accessibilityRole="button"
                  >
                    <Text style={shared.subtitle}>{t('guest.replayLong')}</Text>
                  </Pressable>
                )}
              </View>
            </RefreshableEmpty>
          )}
        </CardHeightProvider>

        {overlay ? (
          <View pointerEvents="box-none" style={local.overlay}>
            {overlay}
          </View>
        ) : null}
      </View>

      {/* Actions */}
      {topCard && (
        <View style={local.actions}>
          <Pressable
            style={[local.actionButton, local.passButton]}
            onPress={() => buttonSwipe(-1)}
            accessibilityRole="button"
            accessibilityLabel={t('discover.passButton')}
          >
            <X size={28} color={c.danger} strokeWidth={2.6} />
          </Pressable>

          <Pressable
            style={[local.actionButton, local.interestedButton]}
            onPress={() => buttonSwipe(1)}
            accessibilityRole="button"
            accessibilityLabel={t('discover.likeButton')}
          >
            <Check size={30} color={c.onAccent} strokeWidth={2.7} />
          </Pressable>
        </View>
      )}
    </>
  );
}

function useLocalStyles(cardWidth: number, compact: boolean) {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        header: {
          paddingHorizontal: 22,
          paddingTop: 8,
          paddingBottom: compact ? 8 : 14,
        },

        filterRow: {
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: 8,
          marginTop: 8,
        },
        filterChip: {
          paddingHorizontal: 12,
          paddingVertical: 8,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: c.surface,
        },
        filterChipActive: { backgroundColor: c.accent, borderColor: c.accent },
        filterChipText: { fontSize: 12.5, fontWeight: '700', color: c.text },
        filterChipTextActive: { color: c.onAccent },

        deck: {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
        },

        overlay: {
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 4,
          zIndex: 50,
        },

        card: {
          position: 'absolute',
          width: cardWidth,
          height: '96%',
          backgroundColor: c.surface,
          borderRadius: 28,
          overflow: 'hidden',

          borderWidth: 1,
          borderColor: c.border,

          shadowColor: '#000',
          shadowOffset: {
            width: 0,
            height: 10,
          },
          shadowOpacity: 0.08,
          shadowRadius: 20,

          elevation: 5,
        },

        swipeBadge: {
          position: 'absolute',
          top: 28,
          zIndex: 20,

          paddingHorizontal: 14,
          paddingVertical: 7,

          borderRadius: 10,
          borderWidth: 2,
        },

        passBadge: {
          right: 22,
          borderColor: c.danger,
          transform: [{ rotate: '8deg' }],
        },

        interestedBadge: {
          left: 22,
          borderColor: c.green,
          transform: [{ rotate: '-8deg' }],
        },

        passText: {
          color: c.danger,
          fontWeight: '900',
          fontSize: 15,
        },

        interestedText: {
          color: c.green,
          fontWeight: '900',
          fontSize: 15,
        },

        actions: {
          flexDirection: 'row',
          justifyContent: 'center',
          alignItems: 'center',

          gap: 24,
          paddingTop: compact ? 8 : 12,
          paddingBottom: compact ? 10 : 18,
        },

        actionButton: {
          alignItems: 'center',
          justifyContent: 'center',

          shadowColor: '#000',
          shadowOffset: {
            width: 0,
            height: 5,
          },
          shadowOpacity: 0.08,
          shadowRadius: 10,

          elevation: 3,
        },

        passButton: {
          width: compact ? 52 : 60,
          height: compact ? 52 : 60,
          borderRadius: compact ? 26 : 30,

          backgroundColor: c.surface,

          borderWidth: 1,
          borderColor: c.border,
        },

        interestedButton: {
          width: compact ? 60 : 70,
          height: compact ? 60 : 70,
          borderRadius: compact ? 30 : 35,

          backgroundColor: c.accent,
        },

        headerTop: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
        },

        interestCounter: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
          paddingHorizontal: 12,
          minHeight: 44,
          justifyContent: 'center',
          borderRadius: 22,
          backgroundColor: c.surfaceAlt,
          marginTop: 2,
        },

        infoOverlay: {
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.5)',
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 20,
        },
        infoCard: {
          width: '100%',
          maxWidth: 380,
          padding: 22,
          borderRadius: 24,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
          alignItems: 'center',
          gap: 8,
        },
        infoIcon: {
          width: 48,
          height: 48,
          borderRadius: 24,
          backgroundColor: c.surfaceAlt,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 4,
        },
        infoTitle: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4, color: c.text },
        infoBody: { fontSize: 15, lineHeight: 22, color: c.textSecondary, textAlign: 'center' },
        infoButton: {
          alignSelf: 'stretch',
          marginTop: 10,
          paddingVertical: 14,
          borderRadius: 16,
          backgroundColor: c.accent,
          alignItems: 'center',
        },
        infoButtonText: { fontSize: 16, fontWeight: '800', color: c.onAccent },

        interestCounterText: {
          fontSize: 20,
          fontWeight: '700',
          color: c.text,
        },
      }),
    [c, cardWidth, compact]
  );
}
