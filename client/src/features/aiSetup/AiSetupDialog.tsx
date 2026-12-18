import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import {
  ListChecks,
  Lock,
  Mic,
  NotebookPen,
  Plus,
  Repeat,
  Sparkles,
  Square,
  Utensils,
  X,
  type LucideIcon,
} from 'lucide-react';
import { aiSetupApi } from '@/api/aiSetup';
import { ApiError } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { useAuth } from '@/features/auth/useAuth';
import { userHasModule } from '@/config/appModules';
import { mutationErrorMessage } from '@/features/billing/planLimit';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import { formatDayMonth } from '@/utils/date';
import type { AppLanguage } from '@/i18n';
import type {
  AiSetupApplyResult,
  AiSetupDraft,
  AiSetupModule,
  AiSetupNutritionNumbers,
  AiSetupPeriod,
} from '@/types/aiSetup';
import { AiSetupReview } from '@/features/aiSetup/AiSetupReview';
import { planIsEmpty, savedModules } from '@/features/aiSetup/aiSetupPlan';
import { useSpeechInput } from '@/features/aiSetup/useSpeechInput';
import { AiSetupQuestions } from '@/features/aiSetup/AiSetupQuestions';
import {
  AI_SETUP_FIELD_MAX,
  AI_SETUP_TEXT_MAX,
  AI_SETUP_TEXT_MIN,
  EMPTY_ANSWERS,
  answersLength,
  answersPayload,
  bodyPayload,
  type AnswersState,
} from '@/features/aiSetup/aiSetupAnswers';
import { useNutritionSettings } from '@/features/nutrition/useNutrition';
import { useAccountToday } from '@/features/time/useAccountToday';

const AI_SETUP_SECTIONS: { module: AiSetupModule; Icon: LucideIcon }[] = [
  { module: 'tasks', Icon: ListChecks },
  { module: 'habits', Icon: Repeat },
  { module: 'nutrition', Icon: Utensils },
  { module: 'notes', Icon: NotebookPen },
];

const FIELD_MAX = AI_SETUP_FIELD_MAX;
const TEXT_MIN = AI_SETUP_TEXT_MIN;
const TEXT_MAX = AI_SETUP_TEXT_MAX;

type Texts = Record<AiSetupModule, string>;
const EMPTY_TEXTS: Texts = { tasks: '', habits: '', nutrition: '', notes: '' };

type NumberField = 'currentWeightKg' | 'weightGoalKg' | 'calorieGoal' | 'stepsGoal' | 'waterGoal';
const NUMBER_FIELDS: { key: NumberField; min: number; max: number; step: number }[] = [
  { key: 'currentWeightKg', min: 20, max: 400, step: 0.1 },
  { key: 'weightGoalKg', min: 20, max: 400, step: 0.1 },
  { key: 'calorieGoal', min: 500, max: 10000, step: 50 },
  { key: 'stepsGoal', min: 1000, max: 100000, step: 500 },
  { key: 'waterGoal', min: 1, max: 20, step: 1 },
];

type AiSetupDialogProps = {
  open: boolean;
  focus?: AiSetupModule;
  initialPeriod?: AiSetupPeriod;
  /** Right after sign-up: full screen, as step 2 of the onboarding quiz. */
  welcome?: boolean;
  onClose: () => void;
  /** Called after Approve saved the plan. */
  onSaved: (result: AiSetupApplyResult, modules: AiSetupModule[]) => void;
};

function errorKey(error: unknown): string | null {
  const code = error instanceof ApiError ? error.code : null;
  switch (code) {
    case 'AI_SETUP_DAILY_LIMIT':
      return 'aiSetup.errors.dailyLimit';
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

function defaultModules(
  user: Parameters<typeof userHasModule>[0],
  focus?: AiSetupModule,
): AiSetupModule[] {
  const on = AI_SETUP_SECTIONS.map((section) => section.module).filter((module) =>
    userHasModule(user, module),
  );
  const picked = on.length > 0 ? on : ['tasks' as const, 'habits' as const];
  return focus && !picked.includes(focus) ? [...picked, focus] : picked;
}

export function AiSetupDialog({ open, focus, initialPeriod, welcome = false, onClose, onSaved }: AiSetupDialogProps) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { today } = useAccountToday();

  const [period, setPeriod] = useState<AiSetupPeriod>(initialPeriod ?? 'week');
  const [modules, setModules] = useState<AiSetupModule[]>(() => defaultModules(user, focus));
  const [texts, setTexts] = useState<Texts>(EMPTY_TEXTS);
  const [numbers, setNumbers] = useState<Record<NumberField, string>>({
    currentWeightKg: '',
    weightGoalKg: '',
    calorieGoal: '',
    stepsGoal: '',
    waterGoal: '',
  });
  const [answers, setAnswers] = useState<AnswersState>(EMPTY_ANSWERS);
  const [bodyFilled, setBodyFilled] = useState(false);
  const [draft, setDraft] = useState<AiSetupDraft | null>(null);
  const [enable, setEnable] = useState<AiSetupModule[]>([]);
  const [building, setBuilding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fieldRefs = useRef<Partial<Record<AiSetupModule, HTMLTextAreaElement | null>>>({});

  const onMicDenied = useCallback(() => setError(t('aiSetup.errors.micDenied')), [t]);
  const speech = useSpeechInput(language, onMicDenied);

  // Start fresh each time the dialog opens (adjusted during render).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setPeriod(initialPeriod ?? 'week');
      setModules(defaultModules(user, focus));
      setTexts(EMPTY_TEXTS);
      setAnswers(EMPTY_ANSWERS);
      setBodyFilled(false);
      setNumbers({ currentWeightKg: '', weightGoalKg: '', calorieGoal: '', stepsGoal: '', waterGoal: '' });
      setDraft(null);
      setEnable([]);
      setError(null);
    }
  }

  // The body profile saved for the calorie calculator fills the nutrition questions once.
  const settings = useNutritionSettings(open && modules.includes('nutrition'));
  if (open && !bodyFilled && settings.data) {
    setBodyFilled(true);
    const saved = settings.data.settings;
    setAnswers((current) => ({
      ...current,
      body: {
        bodySex: current.body.bodySex || saved.bodySex || '',
        bodyAge: current.body.bodyAge || (saved.bodyAge ? String(saved.bodyAge) : ''),
        bodyHeightCm: current.body.bodyHeightCm || (saved.bodyHeightCm ? String(saved.bodyHeightCm) : ''),
        bodyActivity: current.body.bodyActivity || saved.bodyActivity || '',
      },
    }));
  }

  const speechAbort = speech.abort;
  useEffect(() => {
    if (!open) speechAbort();
  }, [open, speechAbort]);

  // Focus the requested section's field when the dialog opens.
  useEffect(() => {
    if (!open || draft) return;
    const target = focus ?? modules[0];
    if (!target) return;
    const timer = window.setTimeout(() => fieldRefs.current[target]?.focus(), 60);
    return () => window.clearTimeout(timer);
    // Only on open: later module toggles must not steal the focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useLockBodyScroll(open);

  // Escape closes, unless something is being sent.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !building && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, building, saving, onClose]);

  if (!open) return null;

  const pickedTextLength =
    modules.reduce((sum, module) => sum + texts[module].trim().length, 0) + answersLength(answers, modules);
  const typedNumbers: AiSetupNutritionNumbers = {};
  if (modules.includes('nutrition')) {
    for (const field of NUMBER_FIELDS) {
      const value = Number(numbers[field.key].replace(',', '.'));
      if (numbers[field.key].trim() && Number.isFinite(value) && value >= field.min && value <= field.max) {
        typedNumbers[field.key] = value;
      }
    }
  }
  // Only goal numbers count as "something to plan"; the body profile alone is not a plan.
  const hasNumbers = Object.keys(typedNumbers).length > 0;
  if (modules.includes('nutrition')) {
    for (const [key, value] of Object.entries(bodyPayload(answers))) {
      if (value !== null) Object.assign(typedNumbers, { [key]: value });
    }
  }
  const sendNumbers = Object.keys(typedNumbers).length > 0;
  const canBuild =
    modules.length > 0 && (pickedTextLength >= TEXT_MIN || hasNumbers) && pickedTextLength <= TEXT_MAX;

  const toggleModule = (module: AiSetupModule) =>
    setModules((current) =>
      current.includes(module)
        ? current.filter((item) => item !== module)
        : AI_SETUP_SECTIONS.map((section) => section.module).filter(
            (item) => item === module || current.includes(item),
          ),
    );

  const setText = (module: AiSetupModule, value: string) =>
    setTexts((current) => ({ ...current, [module]: value.slice(0, FIELD_MAX) }));

  const addExample = (module: AiSetupModule, example: string) => {
    const current = texts[module].trim();
    setText(module, current ? `${current.replace(/[.!?]?$/, '.')} ${example}` : example);
    fieldRefs.current[module]?.focus();
  };

  const onBuild = async () => {
    speech.stop();
    if (!canBuild) {
      setError(
        pickedTextLength > TEXT_MAX ? t('aiSetup.errors.tooLong') : t('aiSetup.errors.tooShort'),
      );
      return;
    }
    setError(null);
    setBuilding(true);
    try {
      const result = await aiSetupApi.preview({
        period,
        modules,
        texts: modules.reduce<Texts>(
          (all, module) => ({ ...all, [module]: texts[module].trim() }),
          { ...EMPTY_TEXTS },
        ),
        nutrition: sendNumbers ? typedNumbers : undefined,
        answers: answersPayload(answers, modules),
      });
      setDraft(result);
      setEnable(result.modulesToEnable);
    } catch (buildError) {
      const key = errorKey(buildError);
      setError(key ? t(key) : mutationErrorMessage(buildError, t));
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
      onSaved(result, modulesInPlan);
    } catch (saveError) {
      const key = errorKey(saveError);
      setError(key && key !== 'aiSetup.errors.tooShort' ? t(key) : mutationErrorMessage(saveError, t));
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
    : welcome
      ? t('aiSetup.welcome.title')
      : period === 'week'
        ? t('aiSetup.titleWeek')
        : t('aiSetup.titleMonth');

  return createPortal(
    <div
      className={`fixed inset-0 z-[90] flex justify-center overscroll-none ${
        welcome
          ? 'bg-surface md:items-center md:bg-ink/55 md:p-6 md:backdrop-blur-sm'
          : 'items-end bg-ink/40 p-4 sm:items-center'
      }`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-setup-title"
        className={`flex w-full flex-col overflow-hidden bg-panel ${
          welcome
            ? 'h-dvh md:h-auto md:max-h-[94dvh] md:max-w-4xl md:rounded-[2rem] md:border md:border-line md:shadow-[0_28px_80px_rgba(0,0,0,0.28)]'
            : 'max-h-[92vh] max-w-3xl rounded-3xl shadow-lg ring-1 ring-line'
        }`}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line/60 px-5 pt-5 pb-4 sm:px-6">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-brand-500/10 px-2.5 py-1 text-xs font-semibold text-brand-600 dark:text-brand-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              {t('aiSetup.badge')}
              {welcome ? <span className="font-normal opacity-80">· {t('aiSetup.welcome.step')}</span> : null}
            </p>
            <h2 id="ai-setup-title" className="mt-2 text-xl font-semibold text-ink">
              {title}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {draft ? t('aiSetup.review.hint') : welcome ? t('aiSetup.welcome.hint') : t('aiSetup.hint')}
            </p>
          </div>
          <button
            type="button"
            aria-label={t('aiSetup.close')}
            className="rounded-full p-2 text-muted transition hover:bg-brand-500/10 hover:text-ink disabled:opacity-50"
            onClick={onClose}
            disabled={busy}
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
          {draft ? (
            <AiSetupReview
              draft={draft}
              language={language}
              onChange={setDraft}
              enable={enable}
              onEnableChange={setEnable}
            />
          ) : building ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center" role="status">
              <Sparkles className="h-8 w-8 animate-pulse text-brand-500" aria-hidden />
              <p className="text-base font-semibold text-ink">{t('aiSetup.building')}</p>
              <p className="max-w-sm text-sm text-muted">{t('aiSetup.buildingHint')}</p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-full bg-brand-500/[0.07] p-1 ring-1 ring-line/50" role="group">
                  {(['week', 'month'] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={period === option}
                      className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                        period === option ? 'bg-brand-500 text-on-brand shadow-sm' : 'text-muted hover:text-ink'
                      }`}
                      onClick={() => setPeriod(option)}
                    >
                      {t(`aiSetup.periods.${option}`)}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted">{t(`aiSetup.periodHint.${period}`)}</p>
              </div>

              <div>
                <p className="text-sm font-medium text-ink">{t('aiSetup.pickSections')}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {AI_SETUP_SECTIONS.map(({ module, Icon }) => {
                    const on = modules.includes(module);
                    const off = !userHasModule(user, module);
                    return (
                      <button
                        key={module}
                        type="button"
                        aria-pressed={on}
                        className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition ${
                          on
                            ? 'bg-brand-500 text-on-brand'
                            : 'bg-panel text-ink ring-1 ring-line hover:ring-brand-400'
                        }`}
                        onClick={() => toggleModule(module)}
                      >
                        <Icon className="h-4 w-4" aria-hidden />
                        {t(`aiSetup.sections.${module}.label`)}
                        {off ? (
                          <span className={`text-xs ${on ? 'opacity-80' : 'text-muted'}`}>
                            · {t('aiSetup.sectionOff')}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              {modules.length === 0 ? (
                <p className="rounded-2xl bg-brand-50/40 p-4 text-sm text-muted ring-1 ring-line">
                  {t('aiSetup.pickOne')}
                </p>
              ) : null}

              {AI_SETUP_SECTIONS.filter(({ module }) => modules.includes(module)).map(({ module, Icon }) => {
                const examples = t(`aiSetup.sections.${module}.examples`, { returnObjects: true });
                const fieldId = `ai-setup-${module}`;
                const isListening = speech.listening === module;
                return (
                  <section key={module} className="rounded-2xl bg-brand-50/30 p-4 ring-1 ring-line">
                    <label htmlFor={fieldId} className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <Icon className="h-4 w-4 text-brand-500" aria-hidden />
                      {t(`aiSetup.sections.${module}.label`)}
                    </label>
                    <p className="mt-1 text-xs text-muted">{t(`aiSetup.sections.${module}.help`)}</p>
                    <div className="mt-3">
                      <AiSetupQuestions
                        module={module}
                        answers={answers}
                        onChange={setAnswers}
                        language={language}
                        today={today}
                      />
                    </div>
                    {module === 'nutrition' ? (
                      <p className="mt-3 text-xs font-semibold text-ink">{t('aiSetup.questions.nutrition.goals')}</p>
                    ) : null}
                    {module === 'nutrition' ? (
                      <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-5">
                        {NUMBER_FIELDS.map((field) => (
                          <label key={field.key} className="block min-w-0 space-y-1">
                            <span className="block truncate text-xs text-muted">
                              {t(`aiSetup.numbers.${field.key}`)}
                            </span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min={field.min}
                              max={field.max}
                              step={field.step}
                              value={numbers[field.key]}
                              onChange={(event) =>
                                setNumbers((current) => ({ ...current, [field.key]: event.target.value }))
                              }
                              className="w-full rounded-lg border border-line bg-panel px-2.5 py-1.5 text-sm text-ink tabular-nums outline-none focus:border-brand-400"
                            />
                          </label>
                        ))}
                      </div>
                    ) : null}
                    <p className="mt-3 text-xs font-semibold text-ink">{t('aiSetup.moreText')}</p>
                    <div className="relative mt-1">
                      <textarea
                        id={fieldId}
                        ref={(node) => {
                          fieldRefs.current[module] = node;
                        }}
                        value={texts[module]}
                        maxLength={FIELD_MAX}
                        rows={5}
                        onChange={(event) => setText(module, event.target.value)}
                        onInput={(event) => {
                          // Grow with the text, up to about 20 lines; then it scrolls.
                          const node = event.currentTarget;
                          node.style.height = 'auto';
                          node.style.height = `${Math.min(node.scrollHeight + 2, 480)}px`;
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                            event.preventDefault();
                            void onBuild();
                          }
                        }}
                        placeholder={t(`aiSetup.sections.${module}.placeholder`)}
                        className="min-h-32 w-full resize-y rounded-xl border border-line bg-panel px-3 py-2.5 pr-14 text-sm text-ink outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-200"
                      />
                      {speech.supported ? (
                        <button
                          type="button"
                          aria-label={isListening ? t('aiSetup.stopVoice') : t('aiSetup.voice')}
                          aria-pressed={isListening}
                          title={isListening ? t('aiSetup.stopVoice') : t('aiSetup.voice')}
                          className={`absolute right-2.5 bottom-3.5 grid h-9 w-9 place-items-center rounded-full transition ${
                            isListening
                              ? 'animate-pulse bg-red-500 text-white'
                              : 'bg-brand-500/10 text-brand-500 hover:bg-brand-500/20'
                          }`}
                          onClick={() =>
                            isListening
                              ? speech.stop()
                              : speech.start(module, texts[module], (value) => setText(module, value))
                          }
                        >
                          {isListening ? <Square className="h-4 w-4" aria-hidden /> : <Mic className="h-4 w-4" aria-hidden />}
                        </button>
                      ) : null}
                    </div>
                    {Array.isArray(examples) ? (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-muted">{t('aiSetup.examples')}</span>
                        {(examples as string[]).map((example) => (
                          <button
                            key={example}
                            type="button"
                            className="inline-flex items-center gap-1 rounded-full bg-panel px-2.5 py-1 text-xs text-ink ring-1 ring-line transition hover:ring-brand-400"
                            onClick={() => addExample(module, example)}
                          >
                            <Plus className="h-3 w-3 text-brand-500" aria-hidden />
                            {example}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </section>
                );
              })}

              {speech.listening ? <p className="text-xs text-muted">{t('aiSetup.listening')}</p> : null}

              <p className="flex items-start gap-1.5 text-xs text-muted">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                {t('aiSetup.privacy')}
              </p>
            </div>
          )}
          <div className="mt-3">
            <ErrorMessage message={error ?? undefined} />
          </div>
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-line/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-6">
          {draft ? (
            <>
              <Button type="button" variant="secondary" onClick={() => setDraft(null)} disabled={busy}>
                {t('aiSetup.review.edit')}
              </Button>
              <Button
                type="button"
                isLoading={saving}
                disabled={planIsEmpty(draft)}
                onClick={() => void onApprove()}
              >
                ✓ {t('aiSetup.review.approve')}
              </Button>
            </>
          ) : (
            <>
              <span className="mr-auto hidden text-xs text-muted tabular-nums sm:inline">
                {t('aiSetup.counter', { count: pickedTextLength, max: TEXT_MAX })}
              </span>
              <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
                {welcome ? t('aiSetup.welcome.skip') : t('common.cancel')}
              </Button>
              <Button type="button" isLoading={building} disabled={!canBuild} onClick={() => void onBuild()}>
                <Sparkles className="h-4 w-4" aria-hidden />
                {t('aiSetup.build')}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
