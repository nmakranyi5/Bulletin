import { fetchEmailVerified } from '../../../lib/email-verification';
import { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { Alert, LayoutAnimation } from 'react-native';

import { isOpenForCandidates } from '../../../lib/close-date';
import { supabase } from '../../../lib/supabase';
import { fetchBlockedIds } from '../safety/safety';
import { serverNow } from '../../../lib/time';
import { fetchRatings } from '../profile/ratings';
import { fetchVerifications } from '../profile/verifications';
import { MyProfile } from '../profile/use-my-profile';
import { t } from '../../../lib/i18n';
import { TRADE_PROFILE_COLUMNS } from '../../../lib/trades';

// Asks for people with the newest columns and the hidden-account filter; if the database is
// missing a column because a migration hasn't been run (error 42703), falls back to the older
// queries instead of showing nothing. (`hide`: leave out accounts flagged `hidden_from_discover`,
// e.g. an admin account. `rich`: include the trade details.)
async function withFallbacks<R extends { error: { code?: string } | null }>(
  run: (hide: boolean, rich: boolean) => PromiseLike<R>
): Promise<R> {
  let result = await run(true, true);
  for (const [hide, rich] of [
    [true, false],
    [false, false],
  ] as const) {
    if (result.error?.code !== '42703') break;
    result = await run(hide, rich);
  }
  return result;
}

export function useDiscover(
  session: Session | null,
  myProfile: MyProfile | null,
  interestsRemaining: number,
  sendInterest: (toUserId: string, positionId: string | null) => void,
  // Narrows the deck to one trade (employers by who they hire, people by what they do).
  professionFilter: string | null = null
) {
  const [discoverCards, setDiscoverCards] = useState<any[]>([]);
  const [discoverLoading, setDiscoverLoading] = useState(false);
  const [myPositions, setMyPositions] = useState<any[]>([]);
  const [pendingInterestTarget, setPendingInterestTarget] = useState<{
    card: any;
    positions: any[];
  } | null>(null);

  const topCard = discoverCards[0];

  // Which card is expanded to its full details; only ever the top card.
  const [expandedCardId, setExpandedCardId] = useState<string | null>(null);
  const expandTopCard = () => {
    if (!topCard) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedCardId(topCard.id);
  };
  const collapseCard = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedCardId(null);
  };

  // Your open positions, fresh from the database (closing or reopening one elsewhere changes
  // which can be offered). Returns null if they couldn't be loaded.
  const fetchMyPositions = async (): Promise<any[] | null> => {
    if (!session) return null;

    const { data, error } = await supabase
      .from('positions')
      .select('id, title, active, close_at')
      .eq('recruiter_id', session.user.id)
      .eq('active', true);

    if (error) {
      Alert.alert(t('common.error'), error.message);
      return null;
    }

    const open = (data ?? []).filter((p) => isOpenForCandidates(p, serverNow()));
    setMyPositions(open);
    return open;
  };

  // Attaches each person's response rating so the card can show it.
  const withRatings = async (cards: any[]) => {
    const ids = cards.map((c) => c.id);
    const [ratings, verifications, emailVerified] = await Promise.all([
      fetchRatings(ids),
      fetchVerifications(ids),
      fetchEmailVerified(ids),
    ]);
    return cards.map((c) => ({
      ...c,
      rating: ratings[c.id],
      verifications: verifications[c.id],
      email_verified_at: emailVerified[c.id] ?? null,
    }));
  };

  const fetchDiscoverCards = async () => {
    if (!session || !myProfile) return;

    setDiscoverLoading(true);

    await supabase.rpc('close_expired_positions');

    // Skip everyone you already have history with, in either direction: people you've sent
    // an interest to, and people who sent one to you (they're in your Interests, and swiping
    // them here would create a second, reversed interest). Someone whose position closed can
    // show up again (they may have others open).
    const [sentTo, receivedFrom] = await Promise.all([
      supabase
        .from('interests')
        .select('to_user')
        .eq('from_user', session.user.id)
        .neq('status', 'position_closed'),
      supabase
        .from('interests')
        .select('from_user')
        .eq('to_user', session.user.id)
        .neq('status', 'position_closed'),
    ]);

    // If this can't be read, don't build a deck: without it everyone you've already
    // contacted would reappear. Keep the cards already on screen.
    if (sentTo.error || receivedFrom.error) {
      Alert.alert(t('common.error'), (sentTo.error ?? receivedFrom.error)!.message);
      setDiscoverLoading(false);
      return;
    }

    // People you've blocked, or who blocked you (they never see why they vanished).
    const blockedIds = await fetchBlockedIds();

    const excludeIds = [
      ...(sentTo.data ?? []).map((r: any) => r.to_user),
      ...(receivedFrom.data ?? []).map((r: any) => r.from_user),
      ...blockedIds,
      session.user.id,
    ];

    if (myProfile.is_recruiter) {
      const { data, error } = await withFallbacks((hide, rich) => {
        let q = supabase
          .from('profiles')
          .select(
            'id, name, username, avatar_url, phone_verified_at, description, certifications, epa_608_types, trade_start_year, trade_role, location, has_drivers_license, open_schedules, resume_url' +
              (rich ? `, ${TRADE_PROFILE_COLUMNS}` : '')
          )
          .eq('is_recruiter', false)
          // Only people who finished setup (the rest have no name yet).
          .eq('onboarded', true)
          .not('id', 'in', `(${excludeIds.join(',')})`);
        if (rich && professionFilter) q = q.contains('professions', [professionFilter]);
        return hide ? q.eq('hidden_from_discover', false) : q;
      });

      if (error) Alert.alert(t('common.error'), error.message);
      else setDiscoverCards(await withRatings(data ?? []));
    } else {
      const { data, error } = await withFallbacks((hide, rich) => {
        const q = supabase
          .from('profiles')
          .select(
            'id, name, username, avatar_url, phone_verified_at, description, company_name, recruiter_title, company_size, work_types, company_founded_year, licensed_insured, location, positions:positions!recruiter_id(id, title, company, pay_range, pay_type, pay_min, pay_max, pay_extras, urgency, close_at, location, work_style, experience_level, skills, description, active, epa_608_required, schedule_type, schedule_types, min_experience_years' +
              (rich ? ', trade' : '') +
              ')'
          )
          .eq('is_recruiter', true)
          .eq('onboarded', true)
          .not('id', 'in', `(${excludeIds.join(',')})`);
        return hide ? q.eq('hidden_from_discover', false) : q;
      });

      if (error) {
        Alert.alert(t('common.error'), error.message);
      } else {
        const withOpenPositions = (data ?? [])
          .map((r: any) => ({
            ...r,
            positions: (r.positions ?? []).filter(
              (p: any) =>
                isOpenForCandidates(p, serverNow()) &&
                // A trade filter keeps only the employers hiring in that trade.
                (!professionFilter || p.trade === professionFilter)
            ),
          }))
          .filter((r: any) => r.positions.length > 0);
        setDiscoverCards(await withRatings(withOpenPositions));
      }
    }

    setDiscoverLoading(false);
  };

  useEffect(() => {
    if (myProfile) {
      fetchDiscoverCards();
      if (myProfile.is_recruiter) fetchMyPositions();
    }
  }, [myProfile?.is_recruiter, professionFilter]);

  const handlePositionSubmit = (selectedIds: string[]) => {
    if (!pendingInterestTarget) return;

    const ids = selectedIds.slice(0, interestsRemaining);
    if (ids.length < selectedIds.length) {
      Alert.alert(t('discover.limitTitle'), t('discover.limitBody', { count: ids.length }));
    }

    if (selectedIds.length === 0) {
      sendInterest(pendingInterestTarget.card.id, null);
    } else {
      ids.forEach((id) => sendInterest(pendingInterestTarget.card.id, id));
    }

    setPendingInterestTarget(null);
  };

  /*
   * JS-side state update.
   * This is only called through runOnJS from gesture animations.
   */
  const removeTopCard = async (interested: number) => {
    const swipedCard = discoverCards[0];

    setDiscoverCards((prev) => prev.slice(1));

    if (interested > 0 && swipedCard) {
      let relevantPositions: any[];
      if (myProfile?.is_recruiter) {
        // Re-read your positions so one you've just closed isn't offered.
        relevantPositions = (await fetchMyPositions()) ?? myPositions;
      } else {
        const listed = swipedCard.positions ?? [];
        relevantPositions = listed.filter((p: any) => isOpenForCandidates(p, serverNow()));
        if (listed.length > 0 && relevantPositions.length === 0) {
          Alert.alert(
            t('discover.closedTitle'),
            t('discover.closedBody', { company: swipedCard.company_name || swipedCard.name })
          );
          return;
        }
      }

      if (relevantPositions.length === 0) {
        sendInterest(swipedCard.id, null);
      } else {
        setPendingInterestTarget({ card: swipedCard, positions: relevantPositions });
      }
    }
  };

  return {
    discoverCards,
    discoverLoading,
    topCard,
    expandedCardId,
    expandTopCard,
    collapseCard,
    fetchDiscoverCards,
    pendingInterestTarget,
    clearPendingInterestTarget: () => setPendingInterestTarget(null),
    handlePositionSubmit,
    removeTopCard,
  };
}
