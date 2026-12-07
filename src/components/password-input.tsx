import { Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  TextInput,
  TextInputProps,
  TextStyle,
} from 'react-native';
import { View } from 'react-native';
import { useTheme } from '../../lib/app-theme';
import { useT } from '../../lib/i18n';
import { useSharedStyles } from '../styles/shared';

// A password box with the little eye: tap it to see what you typed (and again to hide it).
// Takes the same props as a TextInput; it always starts hidden.
export function PasswordInput({
  style,
  ...props
}: Omit<TextInputProps, 'secureTextEntry' | 'style'> & { style?: StyleProp<TextStyle> }) {
  const c = useTheme().colors;
  const shared = useSharedStyles();
  const t = useT();
  const [shown, setShown] = useState(false);

  return (
    <View style={styles.wrap}>
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        {...props}
        style={[shared.authInput, style, styles.input]}
        placeholderTextColor={props.placeholderTextColor ?? c.muted}
        secureTextEntry={!shown}
      />
      <Pressable
        style={styles.eye}
        onPress={() => setShown((v) => !v)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={shown ? t('auth.hidePassword') : t('auth.showPassword')}
      >
        {shown ? (
          <EyeOff size={20} color={c.textSecondary} strokeWidth={2} />
        ) : (
          <Eye size={20} color={c.textSecondary} strokeWidth={2} />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  // The same gap the other inputs have above them.
  wrap: { marginTop: 8, justifyContent: 'center' },
  // Room on the right for the eye.
  input: { marginTop: 0, paddingRight: 48 },
  eye: {
    position: 'absolute',
    right: 4,
    top: 0,
    bottom: 0,
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
