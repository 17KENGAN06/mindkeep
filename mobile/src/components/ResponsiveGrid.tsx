import { Children, isValidElement, useState, type ReactNode } from 'react';
import {
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

type ResponsiveGridProps = {
  /** 1 = a plain stack (the phone layout). */
  columns: number;
  gap?: number;
  children: ReactNode;
};

/**
 * Cards in equal columns on a tablet. Each cell gets an exact width, so a short last row keeps
 * the same card size instead of stretching. With one column it renders a plain stack.
 */
export function ResponsiveGrid({ columns, gap = 12, children }: ResponsiveGridProps) {
  const [width, setWidth] = useState(0);
  const items = Children.toArray(children);
  if (columns <= 1) return <View style={{ gap }}>{items}</View>;

  const cell = width > 0 ? Math.floor((width - gap * (columns - 1)) / columns) : undefined;
  return (
    <View
      style={[styles.grid, { gap }]}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {items.map((item, index) => (
        <View
          key={isValidElement(item) && item.key != null ? item.key : index}
          style={cell === undefined ? styles.pending : { width: cell }}
        >
          {item}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { alignItems: 'stretch', flexDirection: 'row', flexWrap: 'wrap' },
  // First frame, before the grid has measured itself.
  pending: { flexBasis: '45%', flexGrow: 1 },
  splitRow: { alignItems: 'flex-start', flexDirection: 'row', gap: 24 },
  splitColumn: { flex: 1, gap: 12, minWidth: 0 },
});

type SplitProps = {
  /** false = the phone layout: children render straight into the parent, as before. */
  wide: boolean;
  style?: StyleProp<ViewStyle>;
  onLayout?: (event: LayoutChangeEvent) => void;
  children: ReactNode;
};

/**
 * A row of columns that only exists on wide windows (iPad landscape). On narrower windows it
 * renders its children as they are, so the phone layout stays untouched.
 */
export function SplitRow({ wide, style, onLayout, children }: SplitProps) {
  if (!wide) return <>{children}</>;
  return (
    <View style={[styles.splitRow, style]} onLayout={onLayout}>
      {children}
    </View>
  );
}

/** One column of a SplitRow (flex: 1 unless the style says otherwise). */
export function SplitColumn({ wide, style, onLayout, children }: SplitProps) {
  if (!wide) return <>{children}</>;
  return (
    <View style={[styles.splitColumn, style]} onLayout={onLayout}>
      {children}
    </View>
  );
}
