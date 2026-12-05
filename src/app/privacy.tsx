import Head from 'expo-router/head';
import { Platform } from 'react-native';

import { LegalScreen } from '../features/legal/legal-screen';

export default function PrivacyRoute() {
  return (
    <>
      {Platform.OS === 'web' && (
        <Head>
          <title>Privacy Policy · bulletin.</title>
        </Head>
      )}
      <LegalScreen kind="privacy" />
    </>
  );
}
