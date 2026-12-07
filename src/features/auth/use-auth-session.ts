import { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { handleAuthUrl } from '../../../lib/auth-links';
import { supabase } from '../../../lib/supabase';
import { t } from '../../../lib/i18n';
import { EmployerStatus, isEmployerStatus } from '../../../lib/employer';

// Whether an access token still says "anonymous" (read from its payload; no verification needed,
// the server checks it anyway).
function tokenSaysGuest(token: string | undefined): boolean {
  try {
    const part = token?.split('.')[1];
    if (!part) return false;
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(json).is_anonymous === true;
  } catch {
    return false;
  }
}

// Session, email-link handling (confirm signup / reset password) and onboarding status.
export function useAuthSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [recovering, setRecovering] = useState(false);
  // Keyed by user: a stale `true` from a previous account must never apply to a
  // new one (that made the app fetch a profile row that didn't exist yet).
  const [onboardedState, setOnboardedState] = useState<{
    userId: string;
    value: boolean;
  } | null>(null);
  // For employer accounts: where their approval stands (null for everyone else). Keyed by user
  // for the same reason as above.
  const [employerState, setEmployerState] = useState<{
    userId: string;
    status: EmployerStatus | null;
  } | null>(null);
  // Bumped to run the profile check again (the loading screen's "Try again").
  const [attempt, setAttempt] = useState(0);
  const userId = session?.user.id ?? null;
  const isAnonymous = !!session?.user.is_anonymous;
  const onboarded =
    onboardedState && onboardedState.userId === userId ? onboardedState.value : null;
  const setOnboarded = (value: boolean) => {
    if (userId) setOnboardedState({ userId, value });
  };
  const employerStatus =
    employerState && employerState.userId === userId ? employerState.status : null;
  const setEmployerStatus = (status: EmployerStatus) => {
    if (!userId) return;
    setEmployerState((prev) =>
      prev && prev.userId === userId && prev.status === status ? prev : { userId, status }
    );
  };

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        setSession(session);
      })
      .catch(() => {})
      .finally(() => setAuthLoading(false));

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  // Email links (confirm signup / reset password) open the app with tokens in the URL.
  useEffect(() => {
    const onUrl = async (url: string | null) => {
      const result = await handleAuthUrl(url, (type) => {
        if (type === 'recovery') setRecovering(true);
      });
      if (result.error) {
        setRecovering(false);
        Alert.alert(t('auth.linkProblem'), result.error);
      }
    };

    Linking.getInitialURL().then(onUrl);
    const sub = Linking.addEventListener('url', ({ url }) => onUrl(url));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    // A guest (anonymous) has no profile to set up: that happens once they make an account.
    if (!session || session.user.is_anonymous) return;
    const uid = session.user.id;
    let cancelled = false;

    const ensureProfile = async () => {
      // A guest who just made an account is still carrying the guest access token (its
      // "anonymous" claim only changes on refresh), and the database treats that token as
      // read-only. Swap it for a fresh one before writing anything.
      if (tokenSaysGuest(session.access_token)) {
        const { data: refreshed } = await supabase.auth.refreshSession();
        if (cancelled) return;
        if (refreshed.session && tokenSaysGuest(refreshed.session.access_token)) return;
      }

      let { data: existing, error: lookupError } = (await supabase
        .from('profiles')
        .select('onboarded, is_recruiter, employer_status')
        .eq('id', uid)
        .maybeSingle()) as { data: any; error: { code?: string } | null };
      // Before the approval migration has been run there is no employer_status: everyone is
      // treated as approved.
      if (lookupError?.code === '42703') {
        ({ data: existing, error: lookupError } = (await supabase
          .from('profiles')
          .select('onboarded, is_recruiter')
          .eq('id', uid)
          .maybeSingle()) as { data: any; error: { code?: string } | null });
      }
      if (cancelled) return;
      // Couldn't reach the server: don't guess (a missing row would look like a new account).
      // The loading screen offers to try again.
      if (lookupError) return;

      if (!existing) {
        const { error } = await supabase.from('profiles').insert({
          id: uid,
          is_recruiter: session.user.user_metadata?.role === 'recruiter',
        });
        if (cancelled) return;
        // 23505 = row already exists (e.g. a sign-up trigger or a parallel run).
        if (error && error.code !== '23505') {
          Alert.alert(t('auth.profileSetup'), error.message);
        }
        setOnboardedState({ userId: uid, value: false });
        setEmployerState({
          userId: uid,
          status: session.user.user_metadata?.role === 'recruiter' ? 'pending' : null,
        });
      } else {
        setOnboardedState({ userId: uid, value: existing.onboarded ?? false });
        setEmployerState({
          userId: uid,
          status: !existing.is_recruiter
            ? null
            : isEmployerStatus(existing.employer_status)
              ? existing.employer_status
              : 'approved',
        });
      }
    };

    ensureProfile();
    return () => {
      cancelled = true;
    };
    // Re-run per user, not on every token refresh.
  }, [userId, isAnonymous, attempt]);

  const retry = () => setAttempt((n) => n + 1);

  return {
    session,
    authLoading,
    recovering,
    setRecovering,
    onboarded,
    setOnboarded,
    employerStatus,
    setEmployerStatus,
    retry,
  };
}
