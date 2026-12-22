import { Fragment, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import Activity from 'lucide-react-native/icons/activity';
import { fonts } from '../../config/fonts';
import type { AppLanguage } from '../../i18n';
import type { DiaryDayFact } from '../../types/diary';
import { formatDayMonth } from '../../utils/date';
import { useTheme } from '../theme/useTheme';
import { DiaryCard } from './DiaryCard';
import { hoursLabel } from './format';
import { moodSoft } from './weather';

const HEIGHT = 190;
const PAD_T = 12;
const PAD_B = 24;

/**
 * Four weeks: bars are the hours of task work (tinted with the day's weather), the dashed line is
 * the usual day, the line with dots is energy. Overwork shows as tall bars with the line going down.
 */
export function LoadEnergyChart({ days, normMinutes }: { days: DiaryDayFact[]; normMinutes: number | null }) {
  const { t, i18n } = useTranslation();
  const { colors, theme } = useTheme();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  const [width, setWidth] = useState(0);

  const maxMinutes = Math.max(240, (normMinutes ?? 0) * 1.6, ...days.map((day) => day.minutes));
  const plotH = HEIGHT - PAD_T - PAD_B;
  const step = width / Math.max(days.length, 1);
  const barW = Math.max(4, step * 0.62);
  const x = (i: number) => step * i + step / 2;
  const yMinutes = (minutes: number) => PAD_T + plotH * (1 - minutes / maxMinutes);
  const yEnergy = (energy: number) => PAD_T + plotH * (1 - (energy - 0.5) / 5);

  const points = days.flatMap((day, i) => (day.energy ? [{ i, y: yEnergy(day.energy), energy: day.energy }] : []));
  const path = points
    .map((point, n) => `${n === 0 || point.i - points[n - 1]!.i > 3 ? 'M' : 'L'}${x(point.i)},${point.y}`)
    .join(' ');
  const hasData = days.some((day) => day.minutes > 0 || day.energy);

  const legend = (mark: React.ReactNode, text: string) => (
    <View style={styles.legendItem}>
      {mark}
      <Text style={[styles.legendText, { color: colors.muted }]}>{text}</Text>
    </View>
  );

  return (
    <DiaryCard Icon={Activity} title={t('diary.stats.chartTitle')}>
      <View style={styles.legend}>
        {legend(<View style={[styles.legendBar, { backgroundColor: moodSoft(4, theme, 55) }]} />, t('diary.stats.legendWork'))}
        {legend(<View style={[styles.legendLine, { backgroundColor: colors.brand }]} />, t('diary.stats.legendEnergy'))}
        {normMinutes
          ? legend(
              <View style={[styles.legendDash, { borderColor: colors.muted }]} />,
              t('diary.stats.legendNorm', { time: hoursLabel(normMinutes, t) }),
            )
          : null}
      </View>
      {hasData ? (
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={t('diary.stats.chartTitle')}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          style={styles.plot}
        >
          {width > 0 ? (
            <Svg width={width} height={HEIGHT}>
              {days.map((day, i) => {
                const top = yMinutes(day.minutes);
                const weekly = (days.length - 1 - i) % 7 === 0;
                return (
                  <Fragment key={day.date}>
                    {day.minutes > 0 ? (
                      <Rect
                        x={x(i) - barW / 2}
                        y={top}
                        width={barW}
                        height={PAD_T + plotH - top}
                        rx={Math.min(3, barW / 2)}
                        fill={day.mood ? moodSoft(day.mood, theme, 55) : `${colors.ink}1f`}
                      />
                    ) : null}
                    {weekly ? (
                      <SvgText
                        x={i === days.length - 1 ? width : x(i)}
                        y={HEIGHT - 6}
                        fill={colors.muted}
                        fontSize={10.5}
                        fontFamily={fonts.regular}
                        textAnchor={i === days.length - 1 ? 'end' : 'middle'}
                      >
                        {formatDayMonth(day.date, language)}
                      </SvgText>
                    ) : null}
                  </Fragment>
                );
              })}
              {normMinutes ? (
                <Line
                  x1={0}
                  x2={width}
                  y1={yMinutes(normMinutes)}
                  y2={yMinutes(normMinutes)}
                  stroke={colors.muted}
                  strokeDasharray="5 5"
                  strokeWidth={1}
                />
              ) : null}
              {path ? (
                <Path d={path} fill="none" stroke={colors.brand} strokeLinejoin="round" strokeWidth={2.2} />
              ) : null}
              {points.map((point) => (
                <Circle
                  key={point.i}
                  cx={x(point.i)}
                  cy={point.y}
                  r={3}
                  fill={point.energy <= 2 ? colors.brand : colors.panel}
                  stroke={colors.brand}
                  strokeWidth={1.8}
                />
              ))}
            </Svg>
          ) : null}
        </View>
      ) : (
        <Text style={[styles.empty, { borderColor: colors.line, color: colors.muted }]}>
          {t('diary.stats.chartEmpty')}
        </Text>
      )}
    </DiaryCard>
  );
}

const styles = StyleSheet.create({
  legend: { columnGap: 14, flexDirection: 'row', flexWrap: 'wrap', rowGap: 5 },
  legendItem: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  legendText: { fontFamily: fonts.regular, fontSize: 12 },
  legendBar: { borderRadius: 3, height: 10, width: 10 },
  legendLine: { borderRadius: 2, height: 2.5, width: 16 },
  legendDash: { borderStyle: 'dashed', borderWidth: 0.8, height: 0, width: 16 },
  plot: { height: HEIGHT },
  empty: {
    borderRadius: 14,
    borderStyle: 'dashed',
    borderWidth: 1,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    padding: 20,
    textAlign: 'center',
  },
});
