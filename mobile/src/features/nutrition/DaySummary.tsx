import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppIcon, type AppIconName } from '../../components/AppIcon';
import { fonts } from '../../config/fonts';
import { useTheme } from '../theme/useTheme';

export type DaySummaryItem = {
  key: string;
  icon: AppIconName;
  label: string;
  /** Main number, e.g. "1 240". */
  value: string;
  /** Goal or unit after the value, e.g. "/ 2 000 kcal". */
  sub: string;
  /** 0–100; null hides the bar (weight without a goal). */
  percent: number | null;
  done?: boolean;
  over?: boolean;
  onPress: () => void;
};

/**
 * The selected day at a glance: calories, water, steps, weight. Each tile jumps to its card.
 * Two columns on phones, four in a row on tablets.
 */
export function DaySummary({ items, wide }: { items: DaySummaryItem[]; wide: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={styles.grid}>
      {items.map((item) => {
        const accent = item.over ? colors.danger : colors.brand;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="button"
            accessibilityLabel={`${item.label}: ${item.value} ${item.sub}`}
            onPress={item.onPress}
            style={({ pressed }) => [
              styles.tile,
              wide ? styles.tileWide : styles.tilePhone,
              {
                backgroundColor: item.done ? `${colors.brand}1a` : colors.panel,
                borderColor: item.done ? `${colors.brand}66` : colors.line,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <View style={styles.head}>
              <View style={[styles.icon, { backgroundColor: `${accent}1f` }]}>
                <AppIcon name={item.done ? 'checkmark' : item.icon} size={15} color={accent} />
              </View>
              <Text style={[styles.label, { color: colors.muted }]} numberOfLines={1}>
                {item.label}
              </Text>
            </View>
            <Text style={[styles.value, { color: item.over ? colors.danger : colors.ink }]} numberOfLines={1}>
              {item.value}
            </Text>
            <Text style={[styles.sub, { color: colors.muted }]} numberOfLines={1}>
              {item.sub}
            </Text>
            {item.percent == null ? (
              <View style={styles.barSpacer} />
            ) : (
              <View style={[styles.bar, { backgroundColor: colors.line }]}>
                <View style={[styles.fill, { backgroundColor: accent, width: `${item.percent}%` }]} />
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { borderRadius: 18, borderWidth: 1, gap: 2, padding: 12 },
  tilePhone: { flexBasis: '46%', flexGrow: 1 },
  tileWide: { flexBasis: '22%', flexGrow: 1 },
  head: { alignItems: 'center', flexDirection: 'row', gap: 8, marginBottom: 4 },
  icon: { alignItems: 'center', borderRadius: 10, height: 26, justifyContent: 'center', width: 26 },
  label: { flex: 1, fontFamily: fonts.semibold, fontSize: 12 },
  value: { fontFamily: fonts.bold, fontSize: 20, fontVariant: ['tabular-nums'] },
  sub: { fontFamily: fonts.regular, fontSize: 12 },
  bar: { borderRadius: 999, height: 5, marginTop: 8, overflow: 'hidden' },
  barSpacer: { height: 5, marginTop: 8 },
  fill: { borderRadius: 999, height: '100%' },
});
