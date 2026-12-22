import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppIcon, type AppIconName } from '../../components/AppIcon';
import { useLayout } from '../../components/layout';
import { fonts } from '../../config/fonts';
import { useTheme } from '../theme/useTheme';

export type QuickAction = {
  key: string;
  icon: AppIconName;
  label: string;
  /** Small live value next to the label ("3/8"). */
  value?: string;
  busy?: boolean;
  onPress: () => void;
};

/**
 * The few things logged many times a day, one tap each (the "+" sheet holds the rest). Phones: a
 * row of chips that scrolls sideways. Tablets: equal tiles across the column, nothing cut off.
 */
export function QuickActions({ actions }: { actions: QuickAction[] }) {
  const { colors } = useTheme();
  const { isTablet, isWide } = useLayout();
  if (actions.length === 0) return null;

  const icon = (action: QuickAction) => (
    <View style={[styles.icon, { backgroundColor: `${colors.brand}1f` }]}>
      {action.busy ? (
        <ActivityIndicator size="small" color={colors.brand} />
      ) : (
        <AppIcon name={action.icon} color={colors.brand} size={isTablet ? 17 : 15} />
      )}
    </View>
  );
  const value = (action: QuickAction) =>
    action.value ? <Text style={[styles.value, { color: colors.brand }]}>{action.value}</Text> : null;
  const label = (action: QuickAction) => (action.value ? `${action.label}, ${action.value}` : action.label);
  const surface = { backgroundColor: `${colors.panel}e6`, borderColor: colors.line };
  const pressedSurface = {
    backgroundColor: `${colors.brand}1a`,
    borderColor: `${colors.brand}66`,
    transform: [{ scale: 0.97 }],
  };

  if (isTablet) {
    // Landscape: the tiles share half the screen, so six of them take two even rows.
    const rows = isWide && actions.length > 5 ? [actions.slice(0, 3), actions.slice(3)] : [actions];
    return (
      <View style={styles.tiles}>
        {rows.map((row) => (
          <View key={row[0]!.key} style={styles.tileRow}>
            {row.map((action) => (
              <Pressable
                key={action.key}
                accessibilityRole="button"
                accessibilityLabel={label(action)}
                disabled={action.busy}
                onPress={action.onPress}
                style={({ pressed }) => [styles.tile, surface, pressed && pressedSurface]}
              >
                <View style={styles.tileTop}>
                  {icon(action)}
                  {value(action)}
                </View>
                <Text
                  style={[styles.tileLabel, { color: colors.ink }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                >
                  {action.label}
                </Text>
              </Pressable>
            ))}
          </View>
        ))}
      </View>
    );
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.row}
    >
      {actions.map((action) => (
        <Pressable
          key={action.key}
          accessibilityRole="button"
          accessibilityLabel={label(action)}
          disabled={action.busy}
          onPress={action.onPress}
          style={({ pressed }) => [styles.chip, surface, pressed && pressedSurface]}
        >
          {icon(action)}
          <Text style={[styles.label, { color: colors.ink }]}>{action.label}</Text>
          {value(action)}
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Bleeds to the screen edges so chips can scroll past the page padding.
  scroll: { flexGrow: 0, marginBottom: 14, marginHorizontal: -20 },
  row: { alignItems: 'center', gap: 8, paddingHorizontal: 20 },
  chip: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    minHeight: 42,
    paddingLeft: 6,
    paddingRight: 14,
  },
  tiles: { gap: 8, marginBottom: 14 },
  tileRow: { flexDirection: 'row', gap: 8 },
  tile: {
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    flex: 1,
    gap: 7,
    minHeight: 78,
    minWidth: 0,
    paddingHorizontal: 6,
    paddingVertical: 11,
  },
  tileTop: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  tileLabel: { alignSelf: 'stretch', fontFamily: fonts.semibold, fontSize: 13, textAlign: 'center' },
  icon: {
    alignItems: 'center',
    borderRadius: 999,
    height: 30,
    justifyContent: 'center',
    width: 30,
  },
  label: { fontFamily: fonts.semibold, fontSize: 13.5 },
  value: { fontFamily: fonts.bold, fontSize: 12.5 },
});
