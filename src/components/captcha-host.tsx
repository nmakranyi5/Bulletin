import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { captchaBroker, TURNSTILE_SITE_KEY } from '../../lib/captcha';

// Runs the Turnstile check for lib/captcha.ts. Mount it once, near the top of the app. It draws
// nothing unless Turnstile decides the person has to tick a box.

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
// Turnstile only runs on hostnames listed on the widget; phones use the live site's address.
const NATIVE_BASE_URL = process.env.EXPO_PUBLIC_SITE_URL || 'https://bulletinjobs.co';

let scriptPromise: Promise<any> | null = null;
function loadTurnstile(): Promise<any> {
  const w = window as any;
  if (w.turnstile) return Promise.resolve(w.turnstile);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SCRIPT;
      s.async = true;
      s.onload = () => resolve(w.turnstile);
      s.onerror = () => {
        scriptPromise = null; // allow a retry next time
        reject(new Error('turnstile script failed'));
      };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

// Web: draw the widget straight into the page.
function runOnWeb(onDone: (token: string | undefined) => void): () => void {
  let finished = false;
  let widgetId: string | undefined;
  let turnstile: any;

  const overlay = document.createElement('div');
  overlay.setAttribute('data-captcha', '');
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;pointer-events:none;';
  const box = document.createElement('div');
  overlay.appendChild(box);
  document.body.appendChild(overlay);

  const finish = (token: string | undefined) => {
    if (finished) return;
    finished = true;
    try {
      if (turnstile && widgetId !== undefined) turnstile.remove(widgetId);
    } catch {}
    overlay.remove();
    onDone(token);
  };

  loadTurnstile()
    .then((ts) => {
      if (finished) return;
      turnstile = ts;
      widgetId = ts.render(box, {
        sitekey: TURNSTILE_SITE_KEY,
        // Hidden unless the person has to do something.
        appearance: 'interaction-only',
        theme: 'auto',
        callback: (token: string) => finish(token),
        'error-callback': () => finish(undefined),
        'timeout-callback': () => finish(undefined),
        'before-interactive-callback': () => {
          overlay.style.pointerEvents = 'auto';
          overlay.style.background = 'rgba(0,0,0,0.45)';
        },
        'after-interactive-callback': () => {
          overlay.style.pointerEvents = 'none';
          overlay.style.background = 'transparent';
        },
      });
    })
    .catch(() => finish(undefined));

  return () => finish(undefined);
}

const nativeHtml = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:transparent;display:flex;align-items:center;justify-content:center}</style>
</head><body><div id="w"></div>
<script>
  function post(m){window.ReactNativeWebView.postMessage(JSON.stringify(m));}
  function ready(){
    turnstile.render('#w',{
      sitekey:${JSON.stringify(TURNSTILE_SITE_KEY)},
      appearance:'interaction-only',
      callback:function(t){post({token:t});},
      'error-callback':function(){post({failed:true});},
      'timeout-callback':function(){post({failed:true});},
      'before-interactive-callback':function(){post({interactive:true});},
      'after-interactive-callback':function(){post({interactive:false});}
    });
  }
</script>
<script src="${SCRIPT}&onload=ready" async defer onerror="post({failed:true})"></script>
</body></html>`;

// Phones: a tiny invisible web view that grows into a dialog only when a tick box is needed.
function NativeCheck({ id }: { id: number }) {
  const [interactive, setInteractive] = useState(false);
  return (
    <View
      pointerEvents={interactive ? 'auto' : 'none'}
      style={[styles.overlay, interactive && styles.overlayOn]}
    >
      <View style={interactive ? styles.card : styles.hidden}>
        <WebView
          originWhitelist={['*']}
          source={{ html: nativeHtml, baseUrl: NATIVE_BASE_URL }}
          style={styles.web}
          javaScriptEnabled
          domStorageEnabled
          scrollEnabled={false}
          onMessage={(e) => {
            try {
              const m = JSON.parse(e.nativeEvent.data);
              if (m.token) captchaBroker.finish(id, m.token);
              else if (m.failed) captchaBroker.finish(id, undefined);
              else if (typeof m.interactive === 'boolean') setInteractive(m.interactive);
            } catch {}
          }}
          onError={() => captchaBroker.finish(id, undefined)}
        />
      </View>
    </View>
  );
}

export function CaptchaHost() {
  const current = useSyncExternalStore(
    captchaBroker.subscribe,
    captchaBroker.current,
    captchaBroker.current
  );
  const cancel = useRef<null | (() => void)>(null);
  const id = current?.id;

  useEffect(() => {
    if (Platform.OS !== 'web' || id === undefined) return;
    cancel.current = runOnWeb((token) => captchaBroker.finish(id, token));
    return () => {
      cancel.current?.();
      cancel.current = null;
    };
  }, [id]);

  if (Platform.OS === 'web' || id === undefined) return null;
  return <NativeCheck key={id} id={id} />;
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 1,
    height: 1,
    opacity: 0,
    zIndex: 1000,
  },
  overlayOn: {
    width: '100%',
    height: '100%',
    opacity: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hidden: { width: 1, height: 1 },
  card: { width: 320, height: 90, borderRadius: 12, overflow: 'hidden', backgroundColor: '#fff' },
  web: { backgroundColor: 'transparent' },
});
