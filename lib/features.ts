// Switches for features that are built but not turned on yet.

// Texting a code to confirm a mobile number (employer application, and "Verify your phone" in a
// job seeker's profile). Turn it on once an SMS provider is connected in Supabase
// (Authentication > Sign In / Providers > Phone): change `false` to `true`. (The environment
// variable only lets the test builds switch it on.)
export const PHONE_VERIFICATION = process.env.EXPO_PUBLIC_PHONE_VERIFICATION === 'true' || false;
