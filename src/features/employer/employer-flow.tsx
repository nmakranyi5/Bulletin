import { Session } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';

import { checklist, EmployerStatus, firstOpenStep } from '../../../lib/employer';
import { supabase } from '../../../lib/supabase';
import { LoadingScreen } from '../../components/loading-screen';
import { GuestApp } from '../guest/guest-app';
import { ApplicationForm } from './application-form';
import { LoadError } from './load-error';
import { markWaitingForApproval } from './employer-welcome';
import { PendingScreen } from './pending-screen';
import { useEmployerApplication } from './use-employer-application';

// Everything an employer sees until they are approved: the application (account, business &
// license, insurance), then the waiting screen, and a look around the blurred deck. When the
// status turns to approved `onStatus` tells the app, which then shows the normal app.
export function EmployerFlow({
  session,
  onStatus,
}: {
  session: Session;
  onStatus: (status: EmployerStatus) => void;
}) {
  const { app, profile, loaded, error, reload, save, submit } = useEmployerApplication(
    session,
    onStatus
  );
  // Remember on this device that they were waiting, so the welcome shows once they're approved.
  useEffect(() => {
    markWaitingForApproval(session.user.id);
  }, [session.user.id]);
  const [view, setView] = useState<'main' | 'edit' | 'look'>('main');
  // Where the first-time screens start: the first one that isn't finished (kept, so the screen
  // doesn't jump around as each one is saved).
  const startAt = useRef<'account' | 'business' | 'insurance' | null>(null);

  if (!loaded || !profile) {
    return error ? (
      <LoadError message={error} onRetry={reload} />
    ) : (
      <LoadingScreen onRetry={reload} />
    );
  }

  const signOut = () => supabase.auth.signOut();

  if (view === 'look') {
    return (
      <GuestApp
        role="recruiter"
        session={session}
        approval
        onCreateAccount={() => setView('main')}
        onLogIn={() => setView('main')}
      />
    );
  }

  const submitted = !!app?.submitted_at;

  if (!submitted || view === 'edit') {
    startAt.current ??= firstOpenStep(
      checklist(app, !!profile.name?.trim() && !!profile.company_name?.trim())
    );
    const start = startAt.current;
    return (
      <ApplicationForm
        key={submitted ? 'edit' : 'wizard'}
        session={session}
        app={app}
        profile={profile}
        mode={submitted ? 'edit' : 'wizard'}
        startAt={start}
        save={save}
        submit={submit}
        reload={reload}
        onDone={() => setView('main')}
        onExit={submitted ? () => setView('main') : signOut}
      />
    );
  }

  return (
    <PendingScreen
      app={app!}
      profile={profile}
      onRefresh={reload}
      onEdit={() => setView('edit')}
      onLookAround={() => setView('look')}
      onSignOut={signOut}
    />
  );
}
