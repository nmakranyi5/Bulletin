import { supabase, supabaseUrl } from './supabase';

// Email alerts (see supabase/migrations/20261216000000_email_notifications.sql).

// Turns alerts on or off for the signed-in person. Returns an error message, or null when saved.
export async function setEmailAlerts(userId: string, on: boolean): Promise<string | null> {
  const { error } = await supabase
    .from('profiles')
    .update({ email_notifications: on })
    .eq('id', userId);
  return error ? error.message : null;
}

// The "unsubscribe" link in every alert email opens a page in the app, which sends the signed
// token from the link to the notify-user function. Works signed out.
export async function unsubscribeWithToken(token: string): Promise<'ok' | 'invalid' | 'error'> {
  try {
    const res = await fetch(
      `${supabaseUrl}/functions/v1/notify-user/unsubscribe?t=${encodeURIComponent(token)}`,
      { method: 'POST' }
    );
    if (res.ok) return 'ok';
    return res.status === 400 ? 'invalid' : 'error';
  } catch {
    return 'error';
  }
}
