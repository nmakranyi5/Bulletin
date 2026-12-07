// Tells an open web app that a newer version has been published, and whether the device is online.
//
// An installed home-screen app can stay open for days, so it would keep running an old build
// after a deploy. Every build names its main script after its contents (entry-<hash>.js), so
// "is there a new version?" is just "does the live page point at a different script than the
// one running right now?". Phones and the native apps get updates another way: nothing here.

import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

const isWeb = () => Platform.OS === 'web' && typeof window !== 'undefined';

// How often to look, and the minimum gap between looks (coming back to the tab checks too).
const EVERY_MS = 15 * 60_000;
const MIN_GAP_MS = 5 * 60_000;

const ENTRY = /\/_expo\/static\/js\/web\/entry-[A-Za-z0-9]+\.js/;

function runningEntry(): string | null {
  const script = document.querySelector<HTMLScriptElement>(
    'script[src*="/_expo/static/js/web/entry-"]'
  );
  const match = script?.getAttribute('src')?.match(ENTRY);
  return match ? match[0] : null;
}

// The script name in the live page, or null when it can't be read (offline, odd response).
async function liveEntry(): Promise<string | null> {
  const base = process.env.EXPO_BASE_URL ?? '';
  try {
    // no-store skips the browser's saved copy and the header tells our service worker to stand
    // aside; the query keeps older service workers (which saved every page address) from
    // answering with a stale page.
    const res = await fetch(`${base}/?_=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'x-update-check': '1' },
    });
    if (!res.ok) return null;
    return (await res.text()).match(ENTRY)?.[0] ?? null;
  } catch {
    return null;
  }
}

// True once the live site has a different build than the one running.
export function useUpdateAvailable(): boolean {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (!isWeb()) return;
    const current = runningEntry();
    if (!current) return; // development server, or an unexpected page
    let alive = true;
    let last = Date.now();
    let checking = false;

    const check = async () => {
      if (checking || Date.now() - last < MIN_GAP_MS) return;
      checking = true;
      last = Date.now();
      const live = await liveEntry();
      checking = false;
      if (alive && live && live !== current) setAvailable(true);
    };

    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', check);
    const timer = setInterval(check, EVERY_MS);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', check);
      clearInterval(timer);
    };
  }, []);

  return available;
}

// False while the device has no connection (web). Starts true so nothing flashes on load.
export function useOnline(): boolean {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    if (!isWeb()) return;
    const update = () => setOnline(navigator.onLine !== false);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return online;
}

export function reloadApp() {
  if (isWeb()) window.location.reload();
}
