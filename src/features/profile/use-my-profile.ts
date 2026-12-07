import { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { supabase } from '../../../lib/supabase';
import { t } from '../../../lib/i18n';

export type MyProfile = {
  id: string;
  name: string | null;
  username: string | null;
  avatar_url: string | null;
  is_recruiter: boolean;
  epa_608_types: string[] | null;
  trade_start_year: number | null;
  email_verified_at?: string | null;
  phone_verified_at?: string | null;
};

export function useMyProfile(session: Session | null, onboarded: boolean | null) {
  const [myProfile, setMyProfile] = useState<MyProfile | null>(null);

  const fetchMyProfile = async () => {
    if (!session) return;

    const base = 'id, name, username, avatar_url, is_recruiter, epa_608_types, trade_start_year';
    const ask = (columns: string) =>
      supabase.from('profiles').select(columns).eq('id', session.user.id).maybeSingle();

    // The verification columns come from a newer migration: if they aren't there yet, carry on
    // without them rather than getting stuck on the loading screen.
    let { data, error } = await ask(`${base}, email_verified_at, phone_verified_at`);
    if (error && /email_verified_at/.test(error.message)) {
      ({ data, error } = await ask(base));
    }

    if (error) {
      // Stay on the loading screen (which offers to try again) rather than alerting every time.
      if (myProfile) Alert.alert(t('common.error'), error.message);
      return;
    }

    // No row yet (brand-new account): nothing to show, and not worth an error.
    if (data) setMyProfile(data as unknown as MyProfile);
  };

  useEffect(() => {
    if (session && onboarded) fetchMyProfile();
  }, [session, onboarded]);

  return { myProfile, fetchMyProfile };
}
