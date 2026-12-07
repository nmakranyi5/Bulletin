import { Session } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { EmployerApplication, EmployerStatus, isEmployerStatus } from '../../../lib/employer';
import { t } from '../../../lib/i18n';
import { supabase } from '../../../lib/supabase';

export type EmployerProfile = {
  name: string | null;
  company_name: string | null;
  phone_verified_at: string | null;
  employer_status: EmployerStatus;
};

const POLL_MS = 30_000;

// The employer's application and status. Each screen saves with `save` (so leaving and coming
// back resumes where they were); `submit` sends it for review. While they wait it re-checks the
// status every so often, so approval shows up without them doing anything.
export function useEmployerApplication(
  session: Session,
  onStatus: (status: EmployerStatus) => void
) {
  const userId = session.user.id;
  const [app, setApp] = useState<EmployerApplication | null>(null);
  const [profile, setProfile] = useState<EmployerProfile | null>(null);
  const [loaded, setLoaded] = useState(false);
  // Why the application couldn't be loaded (shown instead of an endless spinner).
  const [error, setError] = useState<string | null>(null);
  const onStatusRef = useRef(onStatus);
  onStatusRef.current = onStatus;

  const load = useCallback(async () => {
    const [a, p] = await Promise.all([
      supabase.from('employer_applications').select('*').eq('user_id', userId).maybeSingle(),
      supabase
        .from('profiles')
        .select('name, company_name, phone_verified_at, employer_status')
        .eq('id', userId)
        .maybeSingle(),
    ]);
    const problem = a.error ?? p.error;
    if (problem) {
      setError(problem.message || problem.code || 'Unknown error');
      return;
    }
    if (!p.data) {
      setError('Your profile has not been created yet.');
      return;
    }
    setError(null);
    setApp((a.data as EmployerApplication | null) ?? null);
    if (p.data) {
      const status = isEmployerStatus(p.data.employer_status) ? p.data.employer_status : 'pending';
      setProfile({ ...(p.data as any), employer_status: status });
      onStatusRef.current(status);
    }
    setLoaded(true);
  }, [userId]);

  useEffect(() => {
    load();
    const id = setInterval(load, POLL_MS);
    return () => clearInterval(id);
  }, [load]);

  // Saves what is on one screen. Returns whether it worked (and says why when it didn't).
  const save = async (
    step: 'account' | 'business' | 'insurance' | 'pending',
    data: Record<string, unknown>
  ): Promise<boolean> => {
    const { error } = await supabase.rpc('save_employer_application', {
      p_step: step,
      p_data: data,
    });
    if (error) {
      Alert.alert(t('emp.couldNotSave'), error.message);
      return false;
    }
    await load();
    return true;
  };

  const submit = async (): Promise<boolean> => {
    const { error } = await supabase.rpc('submit_employer_application');
    if (error) {
      Alert.alert(t('emp.couldNotSave'), error.message);
      return false;
    }
    await load();
    return true;
  };

  return { app, profile, loaded, error, reload: load, save, submit };
}
