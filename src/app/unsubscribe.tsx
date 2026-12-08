import Head from 'expo-router/head';
import { Platform } from 'react-native';

import { UnsubscribeScreen } from '../features/notifications/unsubscribe-screen';

export default function UnsubscribeRoute() {
  return (
    <>
      {Platform.OS === 'web' && (
        <Head>
          <title>Email alerts · bulletin.</title>
          {/* A private, per-person link: keep it out of search results. */}
          <meta name="robots" content="noindex" />
        </Head>
      )}
      <UnsubscribeScreen />
    </>
  );
}
