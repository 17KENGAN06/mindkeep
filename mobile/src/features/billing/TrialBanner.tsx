import { Sparkles } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { fonts } from '../../config/fonts';
import { useAuth } from '../auth/useAuth';
import { useTheme } from '../theme/useTheme';
import { trialDaysLeft } from './planLimit';

function formatDate(iso: string, language: string): string {
  return new Intl.DateTimeFormat(language, { day: 'numeric', month: 'long' }).format(new Date(iso));
}

/** "Plus is free until …" while the 14-day trial runs. Tapping it opens the plans. */
export function TrialBanner({ onOpenPlans }: { onOpenPlans?: () => void }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { user } = useAuth();
  if (!user?.trialEndsAt || trialDaysLeft(user) <= 0) return null;
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2);
  const text = t('trial.until', { date: formatDate(user.trialEndsAt, language) });

  return (
    <Pressable
      accessibilityRole={onOpenPlans ? 'button' : 'text'}
      accessibilityLabel={onOpenPlans ? `${text} ${t('trial.keep')}` : text}
      disabled={!onOpenPlans}
      onPress={onOpenPlans}
      style={({ pressed }) => [
        styles.box,
        { backgroundColor: `${colors.brand}1f`, borderColor: `${colors.brand}55`, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <Sparkles size={18} color={colors.brand} strokeWidth={1.8} />
      <View style={styles.copy}>
        <Text style={[styles.text, { color: colors.ink }]}>{text}</Text>
        {onOpenPlans ? <Text style={[styles.link, { color: colors.brand }]}>{t('trial.keep')} →</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 16 },
  copy: { flex: 1, gap: 4 },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  link: { fontFamily: fonts.semibold, fontSize: 14 },
});
