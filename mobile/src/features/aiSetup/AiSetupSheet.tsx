import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { aiSetupApi } from '../../api/aiSetup';
import { ApiError } from '../../api/client';
import { AppIcon } from '../../components/AppIcon';
import { SheetModal } from '../../components/SheetModal';
import { AppButton } from '../../components/ui';
import { useLayout } from '../../components/layout';
import { env } from '../../config/env';
import { fonts } from '../../config/fonts';
import type { AppLanguage } from '../../i18n';
import type {
  AiSetupApplyResult,
  AiSetupDraft,
  AiSetupModule,
  AiSetupPeriod,
} from '../../types/aiSetup';
import { mapAuthError } from '../auth/mapAuthError';
import { planLimitMessage } from '../billing/planLimit';
import { inAppPurchasesEnabled } from '../billing/purchases';
import { useTheme } from '../theme/useTheme';
import { AI_SETUP_TEXT_MIN } from './aiSetupAnswers';
import { ensureAiSetupConsent } from './aiSetupConsent';
import { formatDayMonth } from './aiSetupDates';
import { planIsEmpty, savedModules } from './aiSetupPlan';
import { AiSetupReview } from './AiSetupReview';
import { Field, Hint } from './aiSetupUi';

/** The AI may use every section; switched-off ones are offered in the review. */
const ALL_SECTIONS: AiSetupModule[] = ['tasks', 'habits', 'nutrition', 'notes'];

/** Leaves room for the tapped ideas within the server's limit for one field. */
const QUICK_MAX = 2500;

export type AiSetupSheetProps = {
  visible: boolean;
  /** Ideas already tapped before the sheet opened (the start card on Home). */
  initialIdeas?: string[];
  initialPeriod?: AiSetupPeriod;
  onClose: () => void;
  /** Approve saved the plan. */
  onSaved: (result: AiSetupApplyResult) => void;
};

function errorKey(error: unknown): string | null {
  const code = error instanceof ApiError ? error.code : null;
  switch (code) {
    case 'AI_SETUP_DAILY_LIMIT':
      // Store builds without in-app purchases may not point to a paid plan (see billing/planLimit).
      return env.storeBuild && !inAppPurchasesEnabled ? 'aiSetup.errors.dailyLimitStore' : 'aiSetup.errors.dailyLimit';
    case 'RATE_LIMITED':
      return 'aiSetup.errors.busy';
    case 'AI_SETUP_UNAVAILABLE':
      return 'aiSetup.errors.unavailable';
    case 'AI_SETUP_EMPTY':
      return 'aiSetup.errors.nothingFound';
    case 'TIMEOUT':
      return 'aiSetup.errors.timeout';
    case 'VALIDATION_ERROR':
      return 'aiSetup.errors.tooShort';
    case 'AI_SETUP_FAILED':
      return 'aiSetup.errors.failed';
    default:
      return null;
  }
}

/**
 * AI setup, same as the site's dialog: tap ideas or write what you want, then check the plan.
 * Nothing is saved before Approve.
 */
export function AiSetupSheet(props: AiSetupSheetProps) {
  // A fresh form every time it opens: the content is mounted only while visible.
  return props.visible ? <AiSetupContent {...props} /> : null;
}

function AiSetupContent({ visible, initialIdeas, initialPeriod, onClose, onSaved }: AiSetupSheetProps) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  const { colors } = useTheme();
  const layout = useLayout();
  const queryClient = useQueryClient();

  const [period, setPeriod] = useState<AiSetupPeriod>(initialPeriod ?? 'week');
  const [ideas, setIdeas] = useState<string[]>(initialIdeas ?? []);
  const [quickText, setQuickText] = useState('');
  const [draft, setDraft] = useState<AiSetupDraft | null>(null);
  const [enable, setEnable] = useState<AiSetupModule[]>([]);
  const [building, setBuilding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const wish = [...ideas, quickText.trim()]
    .filter(Boolean)
    .map((part) => part.replace(/[.!?]?$/, '.'))
    .join(' ');

  const onBuild = async () => {
    if (wish.length < AI_SETUP_TEXT_MIN) {
      setError(t('aiSetup.errors.tooShort'));
      return;
    }
    // Apple 5.1.2(i): ask before the first text goes to the third-party AI.
    if (!(await ensureAiSetupConsent(t))) return;
    setError(null);
    setBuilding(true);
    try {
      const result = await aiSetupApi.preview({
        period,
        modules: ALL_SECTIONS,
        // Repeated things come back as tasks; habits are only what the person asks to make a habit.
        texts: { tasks: wish, habits: '', nutrition: '', notes: '' },
        answers: {},
      });
      setDraft(result);
      setEnable(result.modulesToEnable);
    } catch (buildError) {
      const key = errorKey(buildError);
      setError(key ? t(key) : (planLimitMessage(buildError, t) ?? mapAuthError(buildError, t)));
    } finally {
      setBuilding(false);
    }
  };

  const onApprove = async () => {
    if (!draft || planIsEmpty(draft)) return;
    setError(null);
    setSaving(true);
    try {
      const modulesInPlan = savedModules(draft);
      const result = await aiSetupApi.apply({
        period: draft.period,
        habits: draft.habits.map((habit) => ({ ...habit, title: habit.title.trim() })),
        tasks: draft.tasks.map((task) => ({ ...task, title: task.title.trim() })),
        nutrition: draft.nutrition,
        notes: draft.notes.map((note) => ({ title: note.title.trim(), content: note.content.trim() })),
        enableModules: enable.filter((module) => modulesInPlan.includes(module)),
      });
      // Tasks, habits, nutrition, notes, usage counters and the account's modules all changed.
      await queryClient.invalidateQueries();
      onSaved(result);
    } catch (saveError) {
      const key = errorKey(saveError);
      setError(
        key && key !== 'aiSetup.errors.tooShort'
          ? t(key)
          : (planLimitMessage(saveError, t) ?? mapAuthError(saveError, t)),
      );
    } finally {
      setSaving(false);
    }
  };

  const busy = building || saving;
  const title = draft
    ? `${t('aiSetup.review.title')} · ${t('aiSetup.review.period', {
        from: formatDayMonth(draft.from, language),
        to: formatDayMonth(draft.to, language),
      })}`
    : t('aiSetup.quick.title');

  const errorLine = error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null;
  const footer = draft ? (
    <>
      {errorLine}
      <View style={styles.footerRow}>
        <AppButton variant="secondary" label={t('aiSetup.review.edit')} disabled={busy} onPress={() => setDraft(null)} />
        <View style={styles.flex}>
          <AppButton
            icon="checkmark"
            label={t('aiSetup.review.approve')}
            loading={saving}
            disabled={planIsEmpty(draft)}
            onPress={() => void onApprove()}
          />
        </View>
      </View>
    </>
  ) : building ? null : (
    <>
      {errorLine}
      <AppButton icon="sparkles-outline" label={t('aiSetup.build')} disabled={!wish} onPress={() => void onBuild()} />
    </>
  );

  const quickIdeas = t('aiSetup.quick.ideas', { returnObjects: true });

  const periodSwitch = (
    <View style={[styles.segment, { backgroundColor: `${colors.panel}e6`, borderColor: colors.line }]}>
      {(['week', 'month'] as const).map((option) => (
        <Pressable
          key={option}
          accessibilityRole="button"
          accessibilityState={{ selected: period === option }}
          onPress={() => setPeriod(option)}
          style={[styles.segmentItem, period === option && { backgroundColor: colors.brand }]}
        >
          <Text style={[styles.segmentText, { color: period === option ? colors.onBrand : colors.muted }]}>
            {t(`aiSetup.periods.${option}`)}
          </Text>
        </Pressable>
      ))}
    </View>
  );

  return (
    <SheetModal
      visible={visible}
      title={title}
      bodyKey={draft ? 'review' : building ? 'building' : 'form'}
      onClose={busy ? () => undefined : onClose}
      footer={footer}
    >
      {building ? null : <Hint>{t(draft ? 'aiSetup.review.hint' : 'aiSetup.quick.hint')}</Hint>}

      {draft ? (
        <AiSetupReview
          draft={draft}
          language={language}
          onChange={setDraft}
          enable={enable}
          onEnableChange={setEnable}
          wide={layout.isTablet}
        />
      ) : building ? (
        <View style={styles.building}>
          <ActivityIndicator color={colors.brand} size="large" />
          <Text style={[styles.buildingTitle, { color: colors.ink }]}>{t('aiSetup.building')}</Text>
          <Hint>{t('aiSetup.buildingHint')}</Hint>
        </View>
      ) : (
        <View style={styles.form}>
          {/* On top, so the keyboard never covers it. */}
          <Field
            multiline
            accessibilityLabel={title}
            value={quickText}
            maxLength={QUICK_MAX}
            onChangeText={setQuickText}
            placeholder={t('aiSetup.quick.placeholder')}
          />
          <View style={styles.ideas}>
            {(Array.isArray(quickIdeas) ? (quickIdeas as string[]) : []).map((idea) => {
              const on = ideas.includes(idea);
              return (
                <Pressable
                  key={idea}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() =>
                    setIdeas((all) => (all.includes(idea) ? all.filter((item) => item !== idea) : [...all, idea]))
                  }
                  style={({ pressed }) => [
                    styles.idea,
                    layout.isTablet && styles.ideaWide,
                    on
                      ? { backgroundColor: colors.brand, borderColor: colors.brand }
                      : { backgroundColor: colors.panel, borderColor: colors.line },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <AppIcon name={on ? 'checkmark' : 'add'} size={16} color={on ? colors.onBrand : colors.brand} />
                  <Text style={[styles.ideaText, { color: on ? colors.onBrand : colors.ink }]}>{idea}</Text>
                </Pressable>
              );
            })}
          </View>
          {periodSwitch}
        </View>
      )}
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  form: { gap: 16 },
  segment: { borderRadius: 999, borderWidth: 1, flexDirection: 'row', gap: 4, padding: 4 },
  segmentItem: { alignItems: 'center', borderRadius: 999, flex: 1, justifyContent: 'center', minHeight: 42 },
  segmentText: { fontFamily: fonts.semibold, fontSize: 14.5 },
  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // Two in a row on a phone, whatever the length of the text; three on a tablet.
  idea: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    flexBasis: '47%',
    flexDirection: 'row',
    flexGrow: 1,
    gap: 8,
    minHeight: 50,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  ideaWide: { flexBasis: '31%' },
  ideaText: { flex: 1, fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 17 },
  building: { alignItems: 'center', gap: 10, paddingVertical: 60 },
  buildingTitle: { fontFamily: fonts.semibold, fontSize: 17 },
  footerRow: { flexDirection: 'row', gap: 10, paddingBottom: 4 },
  error: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
});
