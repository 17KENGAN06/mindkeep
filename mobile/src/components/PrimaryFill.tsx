import { StyleSheet, View } from 'react-native';
import { useTheme } from '../features/theme/useTheme';

/** The solid brand fill of a primary button, inside its ring. First child of a primarySurface. */
export function PrimaryFill() {
  const { colors } = useTheme();
  return <View pointerEvents="none" style={[styles.fill, { backgroundColor: colors.brand }]} />;
}

const styles = StyleSheet.create({
  fill: { borderRadius: 999, bottom: 2, left: 2, position: 'absolute', right: 2, top: 2 },
});
