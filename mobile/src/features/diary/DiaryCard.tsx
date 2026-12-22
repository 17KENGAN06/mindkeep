import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fonts } from '../../config/fonts';
import { useTheme } from '../theme/useTheme';
import type { WeatherIcon } from './weather';

/** The diary's card: panel, hairline edge, optional title row with an icon and a note on the right. */
export function DiaryCard({
  Icon,
  title,
  right,
  children,
}: {
  Icon?: WeatherIcon;
  title?: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.panel, borderColor: colors.line }]}>
      {title ? (
        <View style={styles.head}>
          {Icon ? <Icon color={colors.brand} size={19} strokeWidth={1.9} /> : null}
          <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
            {title}
          </Text>
          {typeof right === 'string' ? (
            <Text style={[styles.note, { color: colors.muted }]}>{right}</Text>
          ) : (
            right
          )}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, gap: 14, padding: 16 },
  head: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  title: { flex: 1, fontFamily: fonts.semibold, fontSize: 15.5 },
  note: { fontFamily: fonts.regular, fontSize: 12.5 },
});
