import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppIcon } from './AppIcon';
import { useTheme } from '../features/theme/useTheme';
import type { AppLanguage } from '../i18n';
import type { CalendarDaySummary } from '../types/calendar';
import { useAccountToday } from '../features/time/useAccountToday';
import { dateKey, formatMonthTitle, monthGrid, weekdayLabels } from '../utils/date';
import { fonts } from '../config/fonts';

type MonthGridProps = {
  year: number;
  month: number;
  selectedDate: string | null;
  days: CalendarDaySummary[];
  onMonthChange: (year: number, month: number) => void;
  onSelectDate: (date: string) => void;
  /** Starts as one week; the month opens from the title, so the screen's content stays on top. */
  compact?: boolean;
};

type DayStatus = 'overdue' | 'pending' | 'completed' | 'none';

function dayStatus(summary?: CalendarDaySummary): DayStatus {
  if (!summary || summary.total === 0) return 'none';
  if (summary.overdue > 0) return 'overdue';
  if (summary.pending > 0) return 'pending';
  if (summary.completed > 0) return 'completed';
  return 'none';
}

export function MonthGrid({
  year,
  month,
  selectedDate,
  days,
  onMonthChange,
  onSelectDate,
  compact = false,
}: MonthGridProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  const { today } = useAccountToday();
  const labels = weekdayLabels(language);
  const [expanded, setExpanded] = useState(false);
  const weekOnly = compact && !expanded;
  // The week on show: follows the picked day, and the arrows move it on their own.
  const [anchor, setAnchor] = useState(selectedDate ?? today);
  const [anchorFor, setAnchorFor] = useState(selectedDate);
  if (selectedDate !== anchorFor) {
    setAnchorFor(selectedDate);
    if (selectedDate) setAnchor(selectedDate);
  }
  const anchorYear = Number(anchor.slice(0, 4));
  const anchorMonth = Number(anchor.slice(5, 7));
  const anchorGrid = monthGrid(anchorYear, anchorMonth);
  const anchorRow = Math.floor(anchorGrid.findIndex((date) => dateKey(date) === anchor) / 7);
  const grid = weekOnly
    ? anchorGrid.slice(anchorRow * 7, anchorRow * 7 + 7)
    : monthGrid(year, month);
  const moveWeek = (weeks: number) => {
    const next = new Date(anchorYear, anchorMonth - 1, Number(anchor.slice(8, 10)) + weeks * 7);
    setAnchor(dateKey(next));
    if (next.getFullYear() !== year || next.getMonth() + 1 !== month) {
      onMonthChange(next.getFullYear(), next.getMonth() + 1);
    }
  };
  const summaryByDate = new Map(days.map((day) => [day.date, day]));
  const showImportantLegend = days.some((day) => (day.important ?? 0) > 0);
  // As on the site: overdue is a neutral ring, waiting a green ring, done a solid green dot.
  const statusDot: Record<Exclude<DayStatus, 'none'>, DotLook> = {
    overdue: { borderColor: `${colors.ink}99` },
    pending: { borderColor: colors.brand },
    completed: { backgroundColor: colors.brand, borderColor: colors.brand },
  };
  const importantDot: DotLook = { backgroundColor: colors.warn, borderColor: colors.warn };

  const prev = () => {
    if (weekOnly) {
      moveWeek(-1);
      return;
    }
    const date = new Date(year, month - 2, 1);
    onMonthChange(date.getFullYear(), date.getMonth() + 1);
  };
  const next = () => {
    if (weekOnly) {
      moveWeek(1);
      return;
    }
    const date = new Date(year, month, 1);
    onMonthChange(date.getFullYear(), date.getMonth() + 1);
  };

  return (
    <View style={[styles.wrap, { backgroundColor: colors.panel, borderColor: colors.line }]}>
      <View style={styles.nav}>
        <Pressable accessibilityRole="button" onPress={prev} style={styles.navBtn} accessibilityLabel={t('calendar.prevMonth')}>
          <Text style={[styles.navText, { color: colors.brand }]}>‹</Text>
        </Pressable>
        {compact ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            accessibilityLabel={expanded ? t('calendar.showWeek') : t('calendar.showMonth')}
            onPress={() => setExpanded((value) => !value)}
            style={styles.titleButton}
          >
            <Text style={[styles.title, { color: colors.ink }]}>
              {formatMonthTitle(weekOnly ? anchorYear : year, weekOnly ? anchorMonth : month, language)}
            </Text>
            <AppIcon name={expanded ? 'chevron-up' : 'chevron-down'} color={colors.muted} size={16} />
          </Pressable>
        ) : (
          <Text style={[styles.title, { color: colors.ink }]}>{formatMonthTitle(year, month, language)}</Text>
        )}
        <Pressable accessibilityRole="button" onPress={next} style={styles.navBtn} accessibilityLabel={t('calendar.nextMonth')}>
          <Text style={[styles.navText, { color: colors.brand }]}>›</Text>
        </Pressable>
      </View>

      <View style={styles.weekRow}>
        {labels.map((label, index) => (
          <Text key={`${label}-${index}`} style={[styles.weekday, { color: colors.muted }]}>
            {label}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {grid.map((date) => {
          const key = dateKey(date);
          const inMonth = weekOnly || date.getMonth() === month - 1;
          const summary = summaryByDate.get(key);
          const status = dayStatus(summary);
          const selected = key === selectedDate;
          const isToday = key === today;
          return (
            <Pressable accessibilityRole="button"
              key={key}
              onPress={() => onSelectDate(key)}
              style={[
                styles.cell,
                selected && { backgroundColor: `${colors.brand}2E`, borderRadius: 12 },
                isToday && !selected && { borderColor: colors.brand, borderRadius: 12, borderWidth: 1 },
                !inMonth && styles.cellOutside,
              ]}
            >
              <Text
                maxFontSizeMultiplier={1.6}
                style={[
                  styles.day,
                  { color: colors.ink },
                  !inMonth && { color: colors.muted },
                  selected && { color: colors.brand },
                ]}
              >
                {date.getDate()}
              </Text>
              {status !== 'none' || (summary?.important ?? 0) > 0 ? (
                <View style={styles.dots}>
                  {status !== 'none' ? (
                    <View style={[styles.dot, statusDot[status]]} />
                  ) : null}
                  {(summary?.important ?? 0) > 0 ? (
                    <View style={[styles.dot, importantDot]} />
                  ) : null}
                </View>
              ) : (
                <View style={styles.dotSpacer} />
              )}
            </Pressable>
          );
        })}
      </View>

      {weekOnly ? null : (
      <View style={styles.legend}>
        <LegendDot look={statusDot.overdue} label={t('calendar.legend.overdue')} />
        <LegendDot look={statusDot.pending} label={t('calendar.legend.pending')} />
        <LegendDot look={statusDot.completed} label={t('calendar.legend.completed')} />
        {showImportantLegend ? (
          <LegendDot look={importantDot} label={t('calendar.legend.important')} />
        ) : null}
      </View>
      )}
    </View>
  );
}

type DotLook = { backgroundColor?: string; borderColor: string };

function LegendDot({ look, label }: { look: DotLook; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, look]} />
      <Text style={[styles.legendText, { color: colors.muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  nav: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  navBtn: { height: 40, justifyContent: 'center', width: 40 },
  navText: { fontFamily: fonts.regular, fontSize: 28, textAlign: 'center' },
  title: { fontSize: 16, fontFamily: fonts.bold },
  titleButton: { alignItems: 'center', flexDirection: 'row', gap: 6, minHeight: 40 },
  weekRow: { flexDirection: 'row' },
  weekday: { flex: 1, fontSize: 11, fontFamily: fonts.semibold, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: {
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
    width: '14.285%',
  },
  cellOutside: { opacity: 0.4 },
  day: { fontSize: 14, fontFamily: fonts.semibold },
  dots: { flexDirection: 'row', gap: 3, height: 7, marginTop: 3 },
  dot: { borderRadius: 3.5, borderWidth: 1.5, height: 7, width: 7 },
  dotSpacer: { height: 10 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8, paddingHorizontal: 4 },
  legendItem: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  legendDot: { borderRadius: 4.5, borderWidth: 1.5, height: 9, width: 9 },
  legendText: { fontFamily: fonts.regular, fontSize: 12 },
});
