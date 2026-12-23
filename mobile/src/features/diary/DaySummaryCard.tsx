import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import BookOpen from 'lucide-react-native/icons/book-open';
import CalendarCheck from 'lucide-react-native/icons/calendar-check';
import Droplets from 'lucide-react-native/icons/droplets';
import Flame from 'lucide-react-native/icons/flame';
import Footprints from 'lucide-react-native/icons/footprints';
import Repeat from 'lucide-react-native/icons/repeat';
import Scale from 'lucide-react-native/icons/scale';
import Target from 'lucide-react-native/icons/target';
import Timer from 'lucide-react-native/icons/timer';
import { fonts } from '../../config/fonts';
import type { MoreStackParamList } from '../../navigation/types';
import type { DiarySummary } from '../../types/diary';
import { useTheme } from '../theme/useTheme';
import { DiaryCard } from './DiaryCard';
import { hoursLabel } from './format';
import type { WeatherIcon } from './weather';

const SIZE = 84;
const RADIUS = 36;
const LENGTH = 2 * Math.PI * RADIUS;

/** Ring of goals closed that day. */
function GoalsRing({ done, total }: { done: number; total: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const share = total > 0 ? Math.min(1, done / total) : 0;
  return (
    <View style={styles.ring}>
      <Svg width={SIZE} height={SIZE} style={styles.ringArt}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={colors.line} strokeWidth={7} fill="none" />
        {share > 0 ? (
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            stroke={colors.brand}
            strokeWidth={7}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${LENGTH} ${LENGTH}`}
            strokeDashoffset={LENGTH * (1 - share)}
          />
        ) : null}
      </Svg>
      <Text style={[styles.ringValue, { color: colors.ink }]}>
        {done}
        <Text style={[styles.ringTotal, { color: colors.muted }]}>/{total}</Text>
      </Text>
      <Text style={[styles.ringLabel, { color: colors.muted }]} numberOfLines={1}>
        {t('diary.summary.goalsShort')}
      </Text>
    </View>
  );
}

type RowItem = {
  key: string;
  Icon: WeatherIcon;
  label: string;
  value: string;
  met?: boolean;
  onPress: () => void;
};

/** What the day added up to: goals closed, then a row per section that has something. */
export function DaySummaryCard({ summary, date }: { summary: DiarySummary; date: string }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const locale = i18n.resolvedLanguage ?? 'en';
  const { tasks, habits, reviews, nutrition, goals } = summary;
  const nothing = goals.total === 0 && !reviews?.done && !nutrition?.weightKg;
  const openFuel = () => navigation.navigate('Fuel');

  const rows = (
    nothing
      ? []
      : [
          tasks && tasks.total > 0
            ? {
                key: 'tasks',
                Icon: CalendarCheck,
                label: t('diary.summary.tasks', { time: hoursLabel(tasks.minutesDone, t) }),
                value: `${tasks.done}/${tasks.total}`,
                met: tasks.done === tasks.total,
                onPress: () => navigation.navigate('TasksHome', { date, at: Date.now() }),
              }
            : null,
          tasks?.minutesTracked
            ? {
                key: 'tracked',
                Icon: Timer,
                label: t('focus.diary'),
                value: hoursLabel(tasks.minutesTracked, t),
                onPress: () => navigation.navigate('TasksHome', { date, at: Date.now() }),
              }
            : null,
          habits && habits.total > 0
            ? {
                key: 'habits',
                Icon: Repeat,
                label: t('diary.summary.habits'),
                value: `${habits.done}/${habits.total}`,
                met: habits.done === habits.total,
                onPress: () => navigation.navigate('Rhythm'),
              }
            : null,
          reviews && (reviews.done > 0 || reviews.due > 0)
            ? {
                key: 'reviews',
                Icon: BookOpen,
                label: t('diary.summary.reviews'),
                value: String(reviews.done),
                met: reviews.done >= reviews.due,
                onPress: () => navigation.navigate('ReviewInbox'),
              }
            : null,
          ...(nutrition
            ? [
                {
                  key: 'calories',
                  Icon: Flame,
                  label: t('diary.summary.calories'),
                  value: `${nutrition.calories.toLocaleString(locale)} / ${nutrition.calorieGoal.toLocaleString(locale)}`,
                  met: nutrition.caloriesMet,
                  onPress: openFuel,
                },
                {
                  key: 'water',
                  Icon: Droplets,
                  label: t('diary.summary.water'),
                  value: `${nutrition.water}/${nutrition.waterGoal}`,
                  met: nutrition.waterMet,
                  onPress: openFuel,
                },
                {
                  key: 'steps',
                  Icon: Footprints,
                  label: t('diary.summary.steps'),
                  value: nutrition.steps.toLocaleString(locale),
                  met: nutrition.stepsMet,
                  onPress: openFuel,
                },
                nutrition.weightKg !== null
                  ? {
                      key: 'weight',
                      Icon: Scale,
                      label: t('diary.summary.weight'),
                      value: t('diary.summary.kg', { value: nutrition.weightKg.toLocaleString(locale) }),
                      onPress: openFuel,
                    }
                  : null,
              ]
            : []),
        ]
  ).filter((row) => row !== null) as RowItem[];

  return (
    <DiaryCard Icon={Target} title={t('diary.summary.title')}>
      <View style={styles.top}>
        <GoalsRing done={goals.done} total={goals.total} />
        <Text style={[styles.line, { color: colors.muted }]}>
          {goals.total === 0
            ? t('diary.summary.noGoals')
            : goals.done === goals.total
              ? t('diary.summary.allGoals')
              : t('diary.summary.goalsLine', { done: goals.done, total: goals.total })}
        </Text>
      </View>
      {rows.length > 0 ? (
        <View>
          {rows.map(({ key, Icon, label, value, met, onPress }) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={`${label}: ${value}`}
              onPress={onPress}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: `${colors.brand}12` }]}
            >
              <Icon color={met ? colors.brand : colors.muted} size={18} strokeWidth={1.9} />
              <Text style={[styles.rowLabel, { color: colors.muted }]} numberOfLines={1}>
                {label}
              </Text>
              <Text style={[styles.rowValue, { color: met ? colors.brand : colors.ink }]}>{value}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </DiaryCard>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center', flexDirection: 'row', gap: 16 },
  line: { flex: 1, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  ring: { alignItems: 'center', height: SIZE, justifyContent: 'center', width: SIZE },
  ringArt: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
  ringValue: { fontFamily: fonts.bold, fontSize: 19 },
  ringTotal: { fontFamily: fonts.medium, fontSize: 13 },
  ringLabel: { fontFamily: fonts.regular, fontSize: 10.5, maxWidth: 58 },
  row: {
    alignItems: 'center',
    borderRadius: 12,
    flexDirection: 'row',
    gap: 12,
    marginHorizontal: -6,
    minHeight: 44,
    paddingHorizontal: 6,
  },
  rowLabel: { flex: 1, fontFamily: fonts.regular, fontSize: 14 },
  rowValue: { fontFamily: fonts.semibold, fontSize: 14 },
});
