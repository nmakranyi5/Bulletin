import AsyncStorage from '@react-native-async-storage/async-storage';
import { Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';

import { getCaptchaToken } from '../../../lib/captcha';
import { supabase } from '../../../lib/supabase';
import { AuthScreen } from '../auth/auth-screen';
import { GuestApp } from './guest-app';
import { GuestRole, SideScreen } from './side-screen';
import { WelcomeScreen } from './welcome-screen';

type Screen = 'welcome' | 'side' | 'guest' | 'login' | 'signup';

const ROLE_KEY = 'bulletin.guest.role';

// Everything a signed-out visitor can do: the welcome screen, trying the app as a guest, and
// the log-in / sign-up screens.
export function GuestFlow({
  session,
  setRecovering,
}: {
  // The guest's anonymous session, if one exists.
  session: Session | null;
  setRecovering: (value: boolean) => void;
}) {
  const [screen, setScreen] = useState<Screen>('welcome');
  // Where the log-in / sign-up screen's back arrow goes.
  const [authFrom, setAuthFrom] = useState<'welcome' | 'guest'>('welcome');
  const [role, setRole] = useState<GuestRole>('seeker');

  useEffect(() => {
    AsyncStorage.getItem(ROLE_KEY)
      .then((saved) => {
        if (saved === 'seeker' || saved === 'recruiter') setRole(saved);
      })
      .catch(() => {});
  }, []);

  const openAuth = (mode: 'login' | 'signup', from: 'welcome' | 'guest') => {
    setAuthFrom(from);
    setScreen(mode);
  };

  const pickSide = (picked: GuestRole) => {
    setRole(picked);
    AsyncStorage.setItem(ROLE_KEY, picked).catch(() => {});
    setScreen('guest');
    // A guest is an anonymous account: it lets them look through the real deck. If that is
    // turned off (or fails), the practice profiles still work.
    if (!session) {
      getCaptchaToken()
        .then((captchaToken) =>
          supabase.auth.signInAnonymously({ options: { data: { role: picked }, captchaToken } })
        )
        .catch(() => {});
    }
  };

  if (screen === 'side') {
    return <SideScreen onPick={pickSide} onBack={() => setScreen('welcome')} />;
  }

  if (screen === 'guest') {
    return (
      <GuestApp
        role={role}
        session={session}
        onCreateAccount={() => openAuth('signup', 'guest')}
        onLogIn={() => openAuth('login', 'guest')}
        onBack={() => setScreen('welcome')}
      />
    );
  }

  if (screen === 'login' || screen === 'signup') {
    return (
      <AuthScreen
        key={screen}
        setRecovering={setRecovering}
        initialMode={screen === 'signup' ? 'signUp' : 'signIn'}
        initialRole={role}
        onBack={() => setScreen(authFrom)}
        upgradeGuest={screen === 'signup' && !!session}
      />
    );
  }

  return (
    <WelcomeScreen
      onTry={() => setScreen('side')}
      onCreate={() => openAuth('signup', 'welcome')}
      onLogIn={() => openAuth('login', 'welcome')}
    />
  );
}
