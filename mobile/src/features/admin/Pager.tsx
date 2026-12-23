import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../components/AppIcon';
import { fonts } from '../../config/fonts';
import { useTheme } from '../theme/useTheme';

type PagerProps = {
  /** From 0. */
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
};

/** A refreshed list can be shorter than before: the last page that still exists. */
export function clampPage(page: number, pageSize: number, total: number): number {
  return Math.min(page, Math.max(0, Math.ceil(total / pageSize) - 1));
}

/** "11–20 of 134" with arrows under a long admin list; hidden while everything fits on one page. */
export function Pager({ page, pageSize, total, onChange }: PagerProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  if (total <= pageSize) return null;
  const from = page * pageSize + 1;
  const to = Math.min(total, from + pageSize - 1);
  const arrow = (step: -1 | 1) => {
    const disabled = step < 0 ? page === 0 : to >= total;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(step < 0 ? 'admin.pager.prev' : 'admin.pager.next')}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => onChange(page + step)}
        style={({ pressed }) => [
          styles.arrow,
          { borderColor: colors.line, opacity: disabled ? 0.4 : pressed ? 0.6 : 1 },
        ]}
      >
        <AppIcon name={step < 0 ? 'chevron-back' : 'chevron-forward'} color={colors.ink} size={18} />
      </Pressable>
    );
  };
  return (
    <View style={styles.row}>
      <Text accessibilityLiveRegion="polite" style={[styles.range, { color: colors.muted }]}>
        {t('admin.pager.range', { from, to, total })}
      </Text>
      {arrow(-1)}
      {arrow(1)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  range: { flex: 1, fontFamily: fonts.regular, fontSize: 13, fontVariant: ['tabular-nums'] },
  arrow: { alignItems: 'center', borderRadius: 999, borderWidth: 1, height: 44, justifyContent: 'center', width: 44 },
});
