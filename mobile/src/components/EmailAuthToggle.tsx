import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { fonts } from '../config/fonts';
import { useTheme } from '../features/theme/useTheme';
import { AppButton } from './ui';

type EmailAuthToggleProps = {
  open: boolean;
  onOpen: () => void;
  disabled?: boolean;
};

/**
 * Sign-in and sign-up lead with Apple / Google; the email form sits behind this
 * "Continue with email" button (same as the site's EmailAuthSection).
 */
export function EmailAuthToggle({ open, onOpen, disabled = false }: EmailAuthToggleProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View style={styles.wrap}>
      <View style={styles.divider} accessibilityElementsHidden>
        <View style={[styles.line, { backgroundColor: colors.line }]} />
        <Text style={[styles.or, { color: colors.muted }]}>{t('auth.or')}</Text>
        <View style={[styles.line, { backgroundColor: colors.line }]} />
      </View>
      {open ? null : (
        <AppButton
          size="large"
          variant="ghost"
          icon="mail-outline"
          trailingIcon="chevron-down"
          label={t('auth.continueWithEmail')}
          disabled={disabled}
          onPress={onOpen}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 16, marginTop: 20 },
  divider: { alignItems: 'center', flexDirection: 'row', gap: 12, marginBottom: 12 },
  line: { flex: 1, height: 1 },
  or: { fontFamily: fonts.regular, fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase' },
});
