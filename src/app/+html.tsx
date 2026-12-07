import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

// The page around the app on the web (static export). This is where the "install as an app"
// pieces go: the manifest, the home-screen icon and the iOS standalone settings.
export default function Root({ children }: PropsWithChildren) {
  // The site can live in a sub-folder (GitHub Pages project sites), so link files from there.
  const base = process.env.EXPO_BASE_URL ?? '';

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <link rel="manifest" href={`${base}/manifest.webmanifest`} />
        <link rel="apple-touch-icon" href={`${base}/icons/apple-touch-icon.png`} />
        <meta name="application-name" content="bulletin." />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="bulletin." />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="color-scheme" content="light dark" />
        <ScrollViewStyleReset />
        {/* iPhone Safari zooms the whole page in when you tap a text field smaller than 16px, and
            stays zoomed afterwards. Keep fields at 16px on touch screens so it never zooms. */}
        <style
          dangerouslySetInnerHTML={{
            __html:
              '@media (pointer: coarse) { input, textarea, select { font-size: 16px !important; } }' +
              ' html, body { background-color: #F5F5F7; }' +
              ' @media (prefers-color-scheme: dark) { html, body { background-color: #09090B; } }',
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
