import { Lock } from 'lucide-react-native';
import { ReactNode, useMemo } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../../lib/app-theme';
import { useT } from '../../../lib/i18n';

// A real profile as a guest sees it: the card is there, but blurred, and a lock asks for a free
// account to see it. (The text underneath is already stripped down by `lockProfile`, so the blur
// is not the only thing keeping it private.)
export function LockedCard({
  children,
  onUnlock,
  approval = false,
}: {
  children: ReactNode;
  onUnlock: () => void;
  // An employer waiting for approval (not a guest): the lock says "when you're approved".
  approval?: boolean;
}) {
  const c = useTheme().colors;
  const t = useT();
  const local = useMemo(
    () =>
      StyleSheet.create({
        fill: { flex: 1 },
        blurred: Platform.select<any>({
          web: { filter: 'blur(7px)', userSelect: 'none' },
          // Android blurs natively; iOS ignores it and relies on the frosting below.
          default: { filter: [{ blur: 7 }] },
        }),
        frost: {
          ...(StyleSheet.absoluteFill as object),
          backgroundColor: c.surface,
          opacity: Platform.OS === 'web' ? 0.2 : 0.6,
        },
        center: {
          ...(StyleSheet.absoluteFill as object),
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 28,
        },
        badge: {
          width: 52,
          height: 52,
          borderRadius: 26,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: c.accent,
          marginBottom: 14,
        },
        title: {
          fontSize: 19,
          fontWeight: '800',
          color: c.text,
          textAlign: 'center',
          letterSpacing: -0.3,
        },
        body: {
          fontSize: 14,
          lineHeight: 20,
          color: c.textStrong,
          textAlign: 'center',
          marginTop: 6,
        },
        button: {
          marginTop: 16,
          paddingHorizontal: 22,
          paddingVertical: 12,
          borderRadius: 14,
          backgroundColor: c.accent,
        },
        buttonText: { fontSize: 15, fontWeight: '700', color: c.onAccent },
      }),
    [c]
  );

  return (
    <View style={local.fill}>
      <View
        style={[local.fill, local.blurred]}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {children}
      </View>
      <View style={local.frost} pointerEvents="none" />
      <View style={local.center} pointerEvents="box-none">
        <View style={local.badge}>
          <Lock size={22} color={c.onAccent} strokeWidth={2.4} />
        </View>
        <Text style={local.title}>{approval ? t('emp.locked.title') : t('guest.lockedTitle')}</Text>
        <Text style={local.body}>{approval ? t('emp.locked.body') : t('guest.lockedBody')}</Text>
        <Pressable style={local.button} onPress={onUnlock} accessibilityRole="button">
          <Text style={local.buttonText}>
            {approval ? t('emp.wall.button') : t('guest.createFree')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

// Strips what identifies a person from a real card before a guest's screen ever holds it: names
// shrink to a first name and an initial, and free text, handles and contact details are dropped.
// Trade facts stay (they are what the blur is teasing).
export function lockProfile(card: any) {
  const short = (name?: string | null) => {
    const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'Bulletin member';
    return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
  };
  return {
    ...card,
    locked: true,
    name: short(card.name),
    username: null,
    avatar_url: null,
    description: null,
    resume_url: null,
    phone: null,
    email: null,
  };
}
