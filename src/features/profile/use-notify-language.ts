import { useEffect, useRef } from 'react';

import { useI18n } from '../../../lib/i18n';
import { supabase } from '../../../lib/supabase';

// Keeps the language of a person's alert emails in step with the app's language (the server
// can't see what language the app is set to). Quietly does nothing if the database doesn't have
// the column yet.
export function useNotifyLanguage(userId: string, ready: boolean) {
  const { language } = useI18n();
  const synced = useRef<string | null>(null);

  useEffect(() => {
    if (!ready || synced.current === language) return;
    let alive = true;
    (async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('notify_lang')
        .eq('id', userId)
        .maybeSingle();
      if (!alive || error || !data) return;
      if ((data as any).notify_lang !== language) {
        const { error: updateError } = await supabase
          .from('profiles')
          .update({ notify_lang: language })
          .eq('id', userId);
        if (updateError) return;
      }
      synced.current = language;
    })();
    return () => {
      alive = false;
    };
  }, [userId, ready, language]);
}
