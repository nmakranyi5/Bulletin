import Head from 'expo-router/head';
import { Platform } from 'react-native';

import { LegalScreen } from '../features/legal/legal-screen';

export default function TermsRoute() {
  return (
    <>
      {Platform.OS === 'web' && (
        <Head>
          <title>Terms of Service · bulletin.</title>
        </Head>
      )}
      <LegalScreen kind="terms" />
    </>
  );
}
