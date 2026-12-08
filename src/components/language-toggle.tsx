import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../lib/app-theme';
import { LANGUAGES, useI18n } from '../../lib/i18n';
import { useSharedStyles } from '../styles/shared';

// "English  Español": switches the app's language (used on the welcome and login screens).
export function LanguageToggle() {
  const { language, setSetting } = useI18n();
  const shared = useSharedStyles();
  const local = useLocalStyles();

  return (
    <View style={local.row}>
      {LANGUAGES.map((l, i) => (
        <Pressable
          key={l.code}
          onPress={() => setSetting(l.code)}
          accessibilityRole="radio"
          aria-checked={language === l.code}
          hitSlop={14}
        >
          <Text
            style={[
              shared.subtitle,
              local.text,
              language === l.code && local.active,
              i > 0 && { marginLeft: 14 },
            ]}
          >
            {l.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function useLocalStyles() {
  const c = useTheme().colors;

  return useMemo(
    () =>
      StyleSheet.create({
        row: { flexDirection: 'row', justifyContent: 'center' },
        text: { marginTop: 0, fontWeight: '600' },
        active: { color: c.text, textDecorationLine: 'underline' },
      }),
    [c]
  );
}
