import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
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
import { VoiceBars } from '@/features/speech/VoiceBars';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useVisibleArea } from '@/hooks/useVisibleArea';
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
import { useSpeechInput } from '@/features/speech/useSpeechInput';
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
/** Leaves room for the tapped ideas within the server's limit for one field. */
const QUICK_MAX = 2500;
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
/** Asked first in the nutrition step; the other numbers are under "details". */
const MAIN_NUMBERS: NumberField[] = ['currentWeightKg', 'weightGoalKg'];

/** The one question each section asks. */
const ASK_KEY: Record<AiSetupModule, string> = {
  tasks: 'aiSetup.ask.tasks',
  habits: 'aiSetup.questions.habits.list',
  nutrition: 'aiSetup.ask.nutrition',
  notes: 'aiSetup.questions.notes.why',
};

type AiSetupDialogProps = {
  open: boolean;
  focus?: AiSetupModule;
  initialPeriod?: AiSetupPeriod;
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
  // Opened from a section: only that one. "Back" leads to the list with the others.
  if (focus) return [focus];
  const on = AI_SETUP_SECTIONS.map((section) => section.module).filter((module) =>
    userHasModule(user, module),
  );
  return on.length > 0 ? on : ['tasks', 'habits'];
}

/** The first screen: ideas to tap and one field. The AI sorts it into sections by itself. */
const QUICK = -1;
const ALL_SECTIONS = AI_SETUP_SECTIONS.map((section) => section.module);

/**
 * AI setup. One screen is enough: tap ideas or write what you want, then check the plan.
 * "Answer by section" leads to the detailed way: the sections, then one question for each.
 */
export function AiSetupDialog({
  open,
  focus,
  initialPeriod,
  onClose,
  onSaved,
}: AiSetupDialogProps) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { today } = useAccountToday();

  const [period, setPeriod] = useState<AiSetupPeriod>(initialPeriod ?? 'week');
  const [modules, setModules] = useState<AiSetupModule[]>(() => defaultModules(user, focus));
  /** QUICK, or the detailed way: 0 = sections, then 1..modules.length = one section each. */
  const [step, setStep] = useState(QUICK);
  const [ideas, setIdeas] = useState<string[]>([]);
  const [quickText, setQuickText] = useState('');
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
      setStep(QUICK);
      setIdeas([]);
      setQuickText('');
      setTexts(EMPTY_TEXTS);
      setAnswers(EMPTY_ANSWERS);
      setBodyFilled(false);
      setNumbers({
        currentWeightKg: '',
        weightGoalKg: '',
        calorieGoal: '',
        stepsGoal: '',
        waterGoal: '',
      });
      setDraft(null);
      setEnable([]);
      setError(null);
    }
  }

  // The body profile saved for the calorie calculator fills the nutrition questions once.
  const settings = useNutritionSettings(open);
  if (open && !bodyFilled && settings.data) {
    setBodyFilled(true);
    const saved = settings.data.settings;
    setAnswers((current) => ({
      ...current,
      body: {
        bodySex: current.body.bodySex || saved.bodySex || '',
        bodyAge: current.body.bodyAge || (saved.bodyAge ? String(saved.bodyAge) : ''),
        bodyHeightCm:
          current.body.bodyHeightCm || (saved.bodyHeightCm ? String(saved.bodyHeightCm) : ''),
        bodyActivity: current.body.bodyActivity || saved.bodyActivity || '',
      },
    }));
  }

  const speechAbort = speech.abort;
  useEffect(() => {
    if (!open) speechAbort();
  }, [open, speechAbort]);

  // Put the cursor into the step's field. Not on touch screens: the keyboard would cover the question.
  useEffect(() => {
    const module = modules[step - 1];
    if (!open || draft || !module || !window.matchMedia('(pointer: fine)').matches)
      return undefined;
    const timer = window.setTimeout(() => fieldRefs.current[module]?.focus(), 60);
    return () => window.clearTimeout(timer);
    // Only when the step changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, step]);

  useLockBodyScroll(open);
  const visibleArea = useVisibleArea(open);
  // A phone's dialog fills the visible area; a tablet's stays centred in it, above the keyboard.
  const isPhone = useMediaQuery('(max-width: 639px)');
  const overlayRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  // The keyboard took part of the dialog: keep the field being typed in within the scrolled part.
  const visibleHeight = visibleArea?.height;
  useEffect(() => {
    const body = bodyRef.current;
    const field = document.activeElement;
    if (!visibleHeight || !body || !field || !body.contains(field)) return;
    if (!field.matches('input, textarea')) return;
    const box = body.getBoundingClientRect();
    const at = field.getBoundingClientRect();
    if (at.bottom > box.bottom - 8) {
      body.scrollTop += Math.min(at.bottom - box.bottom + 8, at.top - box.top - 8);
    } else if (at.top < box.top) {
      body.scrollTop -= box.top - at.top + 8;
    }
  }, [visibleHeight]);

  // Dragging a part that cannot scroll would pan the whole page behind the keyboard on iOS.
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!open || !overlay) return undefined;
    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length > 1) return;
      let node = event.target instanceof Element ? event.target : null;
      while (node && node !== overlay) {
        if (
          node.scrollHeight > node.clientHeight + 1 &&
          /auto|scroll/.test(getComputedStyle(node).overflowY)
        ) {
          return;
        }
        node = node.parentElement;
      }
      if (event.cancelable) event.preventDefault();
    };
    overlay.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => overlay.removeEventListener('touchmove', onTouchMove);
  }, [open]);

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

  const quick = step === QUICK;
  const wish = [...ideas, quickText.trim()]
    .filter(Boolean)
    .map((part) => part.replace(/[.!?]?$/, '.'))
    .join(' ');
  // The quick way lets the AI use every section; switched-off ones are offered in the review.
  // Without Habits, routines come back as tasks instead.
  const sections = quick
    ? ALL_SECTIONS.filter((module) => module !== 'habits' || userHasModule(user, module))
    : modules;
  const pickedTextLength = quick
    ? wish.length
    : modules.reduce((sum, module) => sum + texts[module].trim().length, 0) +
      answersLength(answers, modules);
  const typedNumbers: AiSetupNutritionNumbers = {};
  if (!quick && modules.includes('nutrition')) {
    for (const field of NUMBER_FIELDS) {
      const value = Number(numbers[field.key].replace(',', '.'));
      if (
        numbers[field.key].trim() &&
        Number.isFinite(value) &&
        value >= field.min &&
        value <= field.max
      ) {
        typedNumbers[field.key] = value;
      }
    }
  }
  // Only goal numbers count as "something to plan"; the body profile alone is not a plan.
  const hasNumbers = Object.keys(typedNumbers).length > 0;
  // Only in the detailed way, where the person sees these fields. The quick way leaves the saved
  // profile out of the request to the AI: the server fills calories from it after the AI's answer.
  if (!quick && modules.includes('nutrition')) {
    for (const [key, value] of Object.entries(bodyPayload(answers))) {
      if (value !== null) Object.assign(typedNumbers, { [key]: value });
    }
  }
  const sendNumbers = Object.keys(typedNumbers).length > 0;
  const canBuild =
    sections.length > 0 &&
    (pickedTextLength >= TEXT_MIN || hasNumbers) &&
    pickedTextLength <= TEXT_MAX;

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
        modules: sections,
        texts: quick
          ? { ...EMPTY_TEXTS, tasks: wish }
          : modules.reduce<Texts>((all, module) => ({ ...all, [module]: texts[module].trim() }), {
              ...EMPTY_TEXTS,
            }),
        nutrition: sendNumbers ? typedNumbers : undefined,
        answers: quick ? {} : answersPayload(answers, modules),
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
        notes: draft.notes.map((note) => ({
          title: note.title.trim(),
          content: note.content.trim(),
        })),
        enableModules: enable.filter((module) => modulesInPlan.includes(module)),
      });
      // Tasks, habits, nutrition, notes, usage counters and the account's modules all changed.
      await queryClient.invalidateQueries();
      onSaved(result, modulesInPlan);
    } catch (saveError) {
      const key = errorKey(saveError);
      setError(
        key && key !== 'aiSetup.errors.tooShort' ? t(key) : mutationErrorMessage(saveError, t),
      );
    } finally {
      setSaving(false);
    }
  };

  const busy = building || saving;
  const steps = AI_SETUP_SECTIONS.filter(({ module }) => modules.includes(module));
  const current = step > 0 ? steps[step - 1] : undefined;
  const lastStep = step > 0 && step >= steps.length;
  const examples = current
    ? t(`aiSetup.sections.${current.module}.examples`, { returnObjects: true })
    : null;
  const stepEmpty = current
    ? !texts[current.module].trim() &&
      Object.keys(answersPayload(answers, [current.module])).length === 0 &&
      (current.module !== 'nutrition' || !hasNumbers)
    : false;
  const title = draft
    ? `${t('aiSetup.review.title')} · ${t('aiSetup.review.period', {
        from: formatDayMonth(draft.from, language),
        to: formatDayMonth(draft.to, language),
      })}`
    : current
      ? t(ASK_KEY[current.module])
      : t(quick ? 'aiSetup.quick.title' : 'aiSetup.pickSections');

  const goTo = (next: number) => {
    speech.stop();
    setError(null);
    setStep(next);
  };

  const openDetailed = () => {
    // Keep what was already said.
    if (wish && !texts.tasks) setText('tasks', wish);
    goTo(focus ? 1 : 0);
  };

  const quickIdeas = t('aiSetup.quick.ideas', { returnObjects: true });

  const periodSwitch = (
    <div
      className="grid grid-cols-2 rounded-full bg-brand-500/[0.07] p-1 ring-1 ring-line/50"
      role="group"
    >
      {(['week', 'month'] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={period === option}
          className={`min-h-10 rounded-full px-3 text-sm font-semibold transition ${
            period === option ? 'bg-brand-500 text-on-brand shadow-sm' : 'text-muted hover:text-ink'
          }`}
          onClick={() => setPeriod(option)}
        >
          {t(`aiSetup.periods.${option}`)}
        </button>
      ))}
    </div>
  );

  const numberFields = (fields: typeof NUMBER_FIELDS) => (
    <div className={`grid grid-cols-2 gap-3 ${fields.length > 2 ? 'sm:grid-cols-3' : ''}`}>
      {fields.map((field) => (
        <label key={field.key} className="flex min-w-0 flex-col justify-end gap-1">
          <span className="block text-xs font-semibold text-ink">
            {t(`aiSetup.numbers.${field.key}`)}
          </span>
          <input
            type="number"
            inputMode="decimal"
            min={field.min}
            max={field.max}
            step={field.step}
            value={numbers[field.key]}
            onChange={(event) => setNumbers((all) => ({ ...all, [field.key]: event.target.value }))}
            className="w-full rounded-xl border border-line bg-panel px-3 py-2 text-sm text-ink tabular-nums outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-200"
          />
        </label>
      ))}
    </div>
  );

  const textField = (field: AiSetupModule | 'quick') => {
    const isListening = speech.listening === field;
    const value = field === 'quick' ? quickText : texts[field];
    const change = (next: string) =>
      field === 'quick' ? setQuickText(next.slice(0, QUICK_MAX)) : setText(field, next);
    const placeholder =
      field === 'quick'
        ? t('aiSetup.quick.placeholder')
        : t(`aiSetup.sections.${field}.placeholder`);
    return (
      <div>
        <div className="relative" data-voice-field>
          <textarea
            aria-label={field === 'quick' || field === 'tasks' ? title : t('aiSetup.moreText')}
            ref={(node) => {
              if (field !== 'quick') fieldRefs.current[field] = node;
            }}
            value={value}
            maxLength={field === 'quick' ? QUICK_MAX : FIELD_MAX}
            rows={field === 'quick' ? 3 : 4}
            onChange={(event) => change(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                void onBuild();
              }
            }}
            placeholder={placeholder}
            className="block min-h-28 w-full resize-y rounded-xl border border-line bg-panel px-3 py-2.5 pr-14 text-sm text-ink outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-200"
          />
          {speech.supported ? (
            <button
              type="button"
              aria-label={isListening ? t('aiSetup.stopVoice') : t('aiSetup.voice')}
              aria-pressed={isListening}
              title={isListening ? t('aiSetup.stopVoice') : t('aiSetup.voice')}
              className={`absolute right-2.5 bottom-2.5 grid h-10 w-10 place-items-center rounded-full transition ${
                isListening
                  ? 'animate-pulse bg-red-500 text-white'
                  : 'bg-brand-500/10 text-brand-500 hover:bg-brand-500/20'
              }`}
              onClick={(event) => {
                if (isListening) {
                  speech.stop();
                  return;
                }
                const element = event.currentTarget
                  .closest('[data-voice-field]')
                  ?.querySelector<HTMLTextAreaElement>('textarea');
                speech.start(field, value, change, element);
              }}
            >
              {isListening ? (
                <Square className="h-4 w-4" aria-hidden />
              ) : (
                <Mic className="h-4 w-4" aria-hidden />
              )}
            </button>
          ) : null}
        </div>
        {isListening ? (
          <p className="mt-1.5 flex items-center gap-2 text-xs text-muted" role="status">
            {speech.ready ? <VoiceBars /> : null}
            {speech.ready ? t('aiSetup.listening') : t('aiSetup.micStarting')}
          </p>
        ) : null}
      </div>
    );
  };

  return createPortal(
    <div
      ref={overlayRef}
      style={
        visibleArea && !isPhone
          ? {
              paddingTop: visibleArea.top + 16,
              paddingBottom: Math.max(
                16,
                window.innerHeight - visibleArea.top - visibleArea.height + 16,
              ),
            }
          : undefined
      }
      className="fixed inset-0 z-[90] flex justify-center overscroll-none bg-panel sm:items-center sm:bg-ink/40 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-setup-title"
        style={
          visibleArea
            ? isPhone
              ? { marginTop: visibleArea.top, height: visibleArea.height }
              : { minHeight: 0 }
            : undefined
        }
        className={`flex h-dvh w-full flex-col overflow-hidden bg-panel sm:h-auto sm:max-h-full sm:rounded-3xl sm:shadow-lg sm:ring-1 sm:ring-line ${
          draft ? 'sm:max-w-3xl' : 'sm:min-h-[30rem] sm:max-w-xl'
        }`}
      >
        <div className="shrink-0 border-b border-line/60 px-5 pt-3 pb-4 sm:px-6 sm:pt-4">
          <div className="flex items-center justify-between gap-3">
            <p className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-brand-500">
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="truncate">
                {current && !draft
                  ? t(`aiSetup.sections.${current.module}.label`)
                  : t('aiSetup.badge')}
              </span>
            </p>
            <button
              type="button"
              aria-label={t('aiSetup.close')}
              className="-mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted transition hover:bg-brand-500/10 hover:text-ink disabled:opacity-50"
              onClick={onClose}
              disabled={busy}
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          {draft || quick ? null : (
            <div
              className="mt-1 flex gap-1.5"
              role="img"
              aria-label={t('aiSetup.step', { current: step + 1, total: steps.length + 1 })}
            >
              {[null, ...steps].map((item, index) => (
                <span
                  key={item?.module ?? 'start'}
                  className={`h-1 flex-1 rounded-full transition-colors ${index <= step ? 'bg-brand-500' : 'bg-brand-500/15'}`}
                />
              ))}
            </div>
          )}
          <h2
            id="ai-setup-title"
            className={`${quick && !draft ? 'mt-1' : 'mt-3'} text-xl font-semibold text-ink`}
          >
            {title}
          </h2>
          {draft || !current ? (
            <p className="mt-1 text-sm text-muted">
              {t(
                draft ? 'aiSetup.review.hint' : quick ? 'aiSetup.quick.hint' : 'aiSetup.shortHint',
              )}
            </p>
          ) : null}
        </div>

        {/* A new step starts at the top. */}
        <div
          key={draft ? 'review' : building ? 'building' : step}
          ref={bodyRef}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6"
        >
          {draft ? (
            <AiSetupReview
              draft={draft}
              language={language}
              onChange={setDraft}
              enable={enable}
              onEnableChange={setEnable}
            />
          ) : building ? (
            <div
              className="flex flex-col items-center justify-center gap-3 py-16 text-center"
              role="status"
            >
              <Sparkles className="h-8 w-8 animate-pulse text-brand-500" aria-hidden />
              <p className="text-base font-semibold text-ink">{t('aiSetup.building')}</p>
              <p className="max-w-sm text-sm text-muted">{t('aiSetup.buildingHint')}</p>
            </div>
          ) : (
            <div className="space-y-5">
              {quick ? (
                <>
                  {/* On top, so the keyboard never covers it and the phone has nothing to move. */}
                  {textField('quick')}
                  <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                    {(Array.isArray(quickIdeas) ? (quickIdeas as string[]) : []).map((idea) => {
                      const on = ideas.includes(idea);
                      return (
                        <button
                          key={idea}
                          type="button"
                          aria-pressed={on}
                          className={`inline-flex min-h-12 min-w-0 items-center gap-2 rounded-2xl px-3 py-1.5 text-left text-[0.8125rem] leading-tight font-medium transition sm:min-h-11 sm:rounded-full sm:px-4 sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                            on
                              ? 'bg-brand-500 text-on-brand'
                              : 'bg-panel text-ink ring-1 ring-line hover:ring-brand-400'
                          }`}
                          onClick={() =>
                            setIdeas((all) =>
                              all.includes(idea)
                                ? all.filter((item) => item !== idea)
                                : [...all, idea],
                            )
                          }
                        >
                          {on ? (
                            <Check className="h-4 w-4 shrink-0" aria-hidden />
                          ) : (
                            <Plus className="h-4 w-4 shrink-0 text-brand-500" aria-hidden />
                          )}
                          {idea}
                        </button>
                      );
                    })}
                  </div>
                  {periodSwitch}
                  <button
                    type="button"
                    className="mx-auto flex min-h-11 items-center gap-1 rounded-full px-4 text-sm font-medium text-muted transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                    onClick={openDetailed}
                  >
                    {t('aiSetup.quick.detailed')}
                    <ChevronRight className="h-4 w-4" aria-hidden />
                  </button>
                </>
              ) : current ? (
                <>
                  {current.module === 'tasks' ? textField('tasks') : null}
                  {current.module === 'nutrition'
                    ? numberFields(
                        NUMBER_FIELDS.filter((field) => MAIN_NUMBERS.includes(field.key)),
                      )
                    : null}
                  <AiSetupQuestions
                    module={current.module}
                    part="main"
                    answers={answers}
                    onChange={setAnswers}
                    language={language}
                    today={today}
                  />
                  {current.module === 'tasks' && Array.isArray(examples) ? (
                    <div className="flex flex-wrap gap-2">
                      {(examples as string[]).map((example) => (
                        <button
                          key={example}
                          type="button"
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-panel px-3 py-1 text-left text-xs text-ink ring-1 ring-line transition hover:ring-brand-400"
                          onClick={() => addExample('tasks', example)}
                        >
                          <Plus className="h-3 w-3 shrink-0 text-brand-500" aria-hidden />
                          {example}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  <details className="group rounded-2xl ring-1 ring-line">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 text-sm font-medium text-ink transition hover:bg-brand-500/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 [&::-webkit-details-marker]:hidden">
                      {t('aiSetup.details')}
                      <ChevronDown
                        className="h-4 w-4 shrink-0 text-muted transition group-open:rotate-180"
                        aria-hidden
                      />
                    </summary>
                    <div className="space-y-4 px-4 pt-2 pb-4">
                      {current.module === 'nutrition'
                        ? numberFields(
                            NUMBER_FIELDS.filter((field) => !MAIN_NUMBERS.includes(field.key)),
                          )
                        : null}
                      <AiSetupQuestions
                        module={current.module}
                        part="more"
                        answers={answers}
                        onChange={setAnswers}
                        language={language}
                        today={today}
                      />
                      {current.module === 'tasks' ? null : (
                        <div className="space-y-1">
                          <p className="text-xs font-semibold text-ink">{t('aiSetup.moreText')}</p>
                          {textField(current.module)}
                        </div>
                      )}
                    </div>
                  </details>

                  {lastStep ? (
                    <p className="flex items-start gap-1.5 text-xs text-muted">
                      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                      {t('aiSetup.privacy')}
                    </p>
                  ) : null}
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    {AI_SETUP_SECTIONS.map(({ module, Icon }) => {
                      const on = modules.includes(module);
                      return (
                        <button
                          key={module}
                          type="button"
                          aria-pressed={on}
                          className={`flex min-h-14 min-w-0 items-center gap-3 rounded-2xl px-3.5 text-left text-sm font-semibold text-ink transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                            on
                              ? 'bg-brand-500/[0.09] ring-2 ring-brand-500'
                              : 'bg-panel ring-1 ring-line hover:ring-brand-400'
                          }`}
                          onClick={() => toggleModule(module)}
                        >
                          <Icon
                            className={`h-5 w-5 shrink-0 ${on ? 'text-brand-500' : 'text-muted'}`}
                            aria-hidden
                          />
                          <span className="min-w-0">
                            <span className="block break-words">
                              {t(`aiSetup.sections.${module}.label`)}
                            </span>
                            {userHasModule(user, module) ? null : (
                              <span className="block text-xs font-normal text-muted">
                                {t('aiSetup.sectionOff')}
                              </span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {periodSwitch}
                </>
              )}

              {!quick && modules.length === 0 ? (
                <p className="rounded-2xl bg-brand-50/40 p-4 text-sm text-muted ring-1 ring-line">
                  {t('aiSetup.pickOne')}
                </p>
              ) : null}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-line/60 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-4 sm:pb-4">
          {error ? (
            <div className="mb-3">
              <ErrorMessage message={error} />
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-2.5">
            {draft ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  className="!w-auto shrink-0"
                  onClick={() => setDraft(null)}
                  disabled={busy}
                >
                  {t('aiSetup.review.edit')}
                </Button>
                <Button
                  type="button"
                  className="flex-1 sm:flex-none"
                  isLoading={saving}
                  disabled={planIsEmpty(draft)}
                  onClick={() => void onApprove()}
                >
                  ✓ {t('aiSetup.review.approve')}
                </Button>
              </>
            ) : (
              <>
                {!quick ? (
                  <Button
                    type="button"
                    variant="secondary"
                    className="!w-auto shrink-0"
                    onClick={() => goTo(step - 1)}
                    disabled={busy}
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden />
                    {t('aiSetup.tour.back')}
                  </Button>
                ) : null}
                {quick || lastStep ? (
                  <Button
                    type="button"
                    className="flex-1 sm:ml-auto sm:flex-none"
                    isLoading={building}
                    disabled={quick && !wish}
                    onClick={() => void onBuild()}
                  >
                    <Sparkles className="h-4 w-4" aria-hidden />
                    {t('aiSetup.build')}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant={stepEmpty ? 'secondary' : 'primary'}
                    className="flex-1 sm:ml-auto sm:flex-none"
                    disabled={modules.length === 0}
                    onClick={() => goTo(step + 1)}
                  >
                    {t(stepEmpty ? 'aiSetup.tour.skip' : 'aiSetup.tour.next')}
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
