import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts } from '../config/fonts';
import { useTheme } from '../features/theme/useTheme';
import type { MoreStackParamList, SectionTabScreen } from '../navigation/types';

export type SectionTab = { screen: SectionTabScreen; label: string };

/**
 * Tabs of a section that has several screens (diary, reviews). A tab replaces the screen, so the
 * back arrow always leaves the section; `tab` makes the change a fade instead of a slide.
 */
export function SectionTabs({ tabs, active }: { tabs: SectionTab[]; active: SectionTabScreen }) {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { backgroundColor: `${colors.panel}e6`, borderColor: colors.line }]}
    >
      {tabs.map((tab) => {
        const selected = tab.screen === active;
        return (
          <Pressable
            key={tab.screen}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => {
              if (!selected) navigation.replace(tab.screen, { tab: true });
            }}
            style={({ pressed }) => [
              styles.tab,
              selected && { backgroundColor: colors.brand },
              pressed && !selected && { backgroundColor: `${colors.brand}14` },
            ]}
          >
            <Text
              style={[styles.label, { color: selected ? colors.onBrand : colors.muted }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderRadius: 999, borderWidth: 1, flexDirection: 'row', gap: 2, padding: 4 },
  // Longer names ("Statistics") get more of the row than short ones.
  tab: {
    alignItems: 'center',
    borderRadius: 999,
    flexGrow: 1,
    flexShrink: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 8,
  },
  label: { fontFamily: fonts.semibold, fontSize: 13.5 },
});
