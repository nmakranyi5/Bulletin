import { ShieldCheck } from 'lucide-react-native';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../lib/app-theme';
import { useT } from '../../lib/i18n';

// "Phone verified" / "Email verified": this person confirmed a real phone number or inbox. (The
// number and address themselves are never shown to anyone.) Renders nothing when they haven't.
export function VerifiedBadge({
  verifiedAt,
  emailVerifiedAt,
}: {
  verifiedAt?: string | null;
  emailVerifiedAt?: string | null;
}) {
  const c = useTheme().colors;
  const t = useT();
  const local = useMemo(
    () =>
      StyleSheet.create({
        row: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
        text: { fontSize: 12, fontWeight: '700', color: c.green },
      }),
    [c]
  );
  if (!verifiedAt && !emailVerifiedAt) return null;

  return (
    <>
      {verifiedAt ? (
        <View style={local.row}>
          <ShieldCheck size={14} color={c.green} strokeWidth={2.4} />
          <Text style={local.text}>{t('ui.phoneVerified')}</Text>
        </View>
      ) : null}
      {emailVerifiedAt ? (
        <View style={local.row}>
          <ShieldCheck size={14} color={c.green} strokeWidth={2.4} />
          <Text style={local.text}>{t('ui.emailVerified')}</Text>
        </View>
      ) : null}
    </>
  );
}
