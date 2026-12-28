import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { Eraser, Lock, Mic, Sparkles, Square, UtensilsCrossed, X } from 'lucide-react';
import { aiSetupApi } from '@/api/aiSetup';
import { ApiError } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { mutationErrorMessage } from '@/features/billing/planLimit';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import { VoiceBars } from '@/features/speech/VoiceBars';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useVisibleArea } from '@/hooks/useVisibleArea';
import { formatDayMonth, formatMonthTitle } from '@/utils/date';
import type { AppLanguage } from '@/i18n';
import type {
  AiSetupApplyResult,
  AiSetupDraft,
  AiSetupModule,
  AiSetupPeriod,
} from '@/types/aiSetup';
import { AiSetupMenu } from '@/features/aiSetup/AiSetupMenu';
import { AiSetupReview } from '@/features/aiSetup/AiSetupReview';
import { AI_TOPICS, type AiTopic } from '@/features/aiSetup/aiSetupTopics';
import { userHasModule } from '@/config/appModules';
import { useAuth } from '@/features/auth/useAuth';
import { useBuildMealPlan, useMealPlan } from '@/features/nutrition/useMealPlan';
import {
  cleanSteps,
  nutritionHasValues,
  planIsEmpty,
  savedModules,
} from '@/features/aiSetup/aiSetupPlan';
import { aiSetupStarts, type AiSetupStart } from '@/features/aiSetup/aiSetupStarts';
import { useAccountToday } from '@/features/time/useAccountToday';
import { ClearDialog } from '@/features/clear/ClearDialog';
import { useSpeechInput } from '@/features/speech/useSpeechInput';
import { AI_SETUP_TEXT_MIN } from '@/features/aiSetup/aiSetupAnswers';

/** The AI may use every section; switched-off ones are offered in the review. */
const ALL_SECTIONS: AiSetupModule[] = ['tasks', 'habits', 'nutrition', 'notes'];
const QUICK_MAX = 2500;

/** Topics written in words; the menu has a form of its own. */
type TextTopic = Exclude<AiTopic, 'menu'>;

type AiSetupDialogProps = {
  open: boolean;
  /** Topic tapped before it opened (the start card on the dashboard). */
  initialTopic?: AiTopic;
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

/** AI setup: pick a topic or write what you want, then check the plan. Nothing is saved before Approve. */
export function AiSetupDialog({
  open,
  initialTopic,
  initialPeriod,
  onClose,
  onSaved,
}: AiSetupDialogProps) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const queryClient = useQueryClient();

  const [period, setPeriod] = useState<AiSetupPeriod>(initialPeriod ?? 'week');
  const { today } = useAccountToday();
  /** First day of a plan made ahead; '' = from today. */
  const [start, setStart] = useState('');
  const { user } = useAuth();
  const hasNutrition = userHasModule(user, 'nutrition');
  const exampleOf = (id: TextTopic) => t(`aiSetup.quick.topics.${id}.example`);
  const firstTopic = initialTopic && initialTopic !== 'menu' ? initialTopic : null;
  const [topic, setTopic] = useState<TextTopic | null>(firstTopic);
  const [quickText, setQuickText] = useState(() => (firstTopic ? exampleOf(firstTopic) : ''));
  /** The menu topic: its form and the finished menu take the place of the text and the plan. */
  const [menu, setMenu] = useState(initialTopic === 'menu');
  const [menuAgain, setMenuAgain] = useState(false);
  const [calculating, setCalculating] = useState(false);
  /** The window that clears a period is open above this one. */
  const [clearing, setClearing] = useState(false);
  const mealPlan = useMealPlan(open && menu);
  // Lives here: the menu is still being made when the window is closed.
  const buildMenu = useBuildMealPlan();
  const [draft, setDraft] = useState<AiSetupDraft | null>(null);
  const [enable, setEnable] = useState<AiSetupModule[]>([]);
  /** The AI answered without a plan (set once: emptying a plan by hand is something else). */
  const [answerOnly, setAnswerOnly] = useState(false);
  const [building, setBuilding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onMicDenied = useCallback(() => setError(t('aiSetup.errors.micDenied')), [t]);
  const speech = useSpeechInput(language, onMicDenied);

  // Start fresh each time the dialog opens (adjusted during render).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setPeriod(initialPeriod ?? 'week');
      setStart('');
      setTopic(firstTopic);
      setQuickText(firstTopic ? exampleOf(firstTopic) : '');
      setMenu(initialTopic === 'menu');
      setMenuAgain(false);
      setCalculating(false);
      setClearing(false);
      setDraft(null);
      setEnable([]);
      setError(null);
    }
  }

  const speechAbort = speech.abort;
  useEffect(() => {
    if (!open) speechAbort();
  }, [open, speechAbort]);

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
      if (event.key === 'Escape' && !building && !saving && !calculating && !clearing) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, building, saving, calculating, clearing, onClose]);

  if (!open) return null;

  const wish = quickText.trim();

  const openMenu = () => {
    if (!buildMenu.isPending) buildMenu.reset();
    setMenuAgain(false);
    setMenu(true);
  };

  /** An untouched example gives way to the next one; the person's own words are never lost. */
  const pickTopic = (id: AiTopic) => {
    speech.stop();
    setError(null);
    if (id === 'menu') {
      openMenu();
      return;
    }
    setMenu(false);
    const example = exampleOf(id);
    const untouched = AI_TOPICS.some((item) => item.id !== 'menu' && exampleOf(item.id) === wish);
    setTopic(id);
    if (!wish || untouched) setQuickText(example);
    else if (!wish.includes(example)) setQuickText(`${wish}\n${example}`.slice(0, QUICK_MAX));
  };

  const onBuild = async () => {
    speech.stop();
    if (wish.length < AI_SETUP_TEXT_MIN) {
      setError(t('aiSetup.errors.tooShort'));
      return;
    }
    setError(null);
    setBuilding(true);
    try {
      const result = await aiSetupApi.preview({
        period,
        ...(start ? { start } : {}),
        modules: ALL_SECTIONS,
        // Repeated things come back as tasks; habits are only what the person asks to make a habit.
        texts: { tasks: wish, habits: '', nutrition: '', notes: '' },
        answers: {},
        explain: true,
      });
      setDraft(result);
      setAnswerOnly(savedModules(result).length === 0);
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
        ...(start ? { start } : {}),
        habits: draft.habits.map((habit) => ({ ...habit, title: habit.title.trim() })),
        tasks: draft.tasks.map((task) => ({
          ...task,
          title: task.title.trim(),
          steps: cleanSteps(task.steps),
        })),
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
  // Only an answer, no plan: the AI said what it cannot do.
  const onlyAnswer = draft !== null && answerOnly;
  const showsMenu = menu && !!mealPlan.data?.plan && !menuAgain && !buildMenu.isPending;
  // Beside a finished plan there are no topics: only the menu and the way back.
  const menuOnly = menu && (showsMenu || draft !== null);
  const title = menuOnly
    ? t('calories.plan.title')
    : onlyAnswer
      ? t('aiSetup.review.noPlan')
      : draft
        ? `${t('aiSetup.review.title')} · ${t('aiSetup.review.period', {
            from: formatDayMonth(draft.from, language),
            to: formatDayMonth(draft.to, language),
          })}`
        : t('aiSetup.quick.title');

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
          onClick={() => {
            if (option === period) return;
            setPeriod(option);
            setStart('');
          }}
        >
          {t(`aiSetup.periods.${option}`)}
        </button>
      ))}
    </div>
  );

  const startLabel = ({ value, from, to }: AiSetupStart) => {
    const [year, month] = from.split('-').map(Number);
    if (value && period === 'month') {
      const name = formatMonthTitle(year!, month!, language);
      return name.charAt(0).toLocaleUpperCase(language) + name.slice(1);
    }
    const range = t('aiSetup.review.period', {
      from: formatDayMonth(from, language),
      to: formatDayMonth(to, language),
    });
    return value ? range : t('aiSetup.start.today', { range });
  };
  const startPicker = (
    <label className="!mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-ink">
      <span className="font-medium">{t(`aiSetup.start.${period}`)}</span>
      <select
        value={start}
        onChange={(event) => setStart(event.target.value)}
        className="min-h-11 min-w-0 flex-1 basis-64 rounded-xl border border-line bg-panel px-3 text-sm text-ink outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-200"
      >
        {aiSetupStarts(period, today).map((option) => (
          <option key={option.value} value={option.value}>
            {startLabel(option)}
          </option>
        ))}
      </select>
    </label>
  );
  // Only tasks have days: habits and goals work from the moment they are saved.
  const startsLater =
    draft !== null &&
    draft.from > today &&
    (draft.habits.length > 0 || nutritionHasValues(draft.nutrition));

  const topicTiles = (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {AI_TOPICS.filter(({ id }) => id !== 'menu' || hasNutrition).map(({ id, Icon }) => {
        const on = menu ? id === 'menu' : topic === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={on}
            className={`flex min-h-12 min-w-0 items-center gap-2.5 rounded-2xl px-3.5 py-2 text-left text-sm leading-tight font-medium text-ink transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
              on ? 'bg-brand-500/15 ring-1 ring-brand-500' : 'ring-1 ring-line hover:ring-brand-400'
            }`}
            onClick={() => pickTopic(id)}
          >
            <Icon className="h-[1.125rem] w-[1.125rem] shrink-0 text-brand-500" aria-hidden />
            <span className="min-w-0 flex-1">{t(`aiSetup.quick.topics.${id}.label`)}</span>
          </button>
        );
      })}
    </div>
  );

  const isListening = speech.listening === 'quick';
  const changeText = (next: string) => {
    setQuickText(next.slice(0, QUICK_MAX));
    // Rewritten from the start: the promise of the topic no longer fits the text.
    if (topic && !next.includes(exampleOf(topic).slice(0, 12))) setTopic(null);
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
          menuOnly ? 'sm:max-w-2xl' : draft ? 'sm:max-w-3xl' : 'sm:min-h-[30rem] sm:max-w-xl'
        }`}
      >
        <div className="shrink-0 border-b border-line/60 px-5 pt-3 pb-4 sm:px-6 sm:pt-4">
          <div className="flex items-center justify-between gap-3">
            <p className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-brand-500">
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="truncate">{t('aiSetup.badge')}</span>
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
          <h2
            id="ai-setup-title"
            className={`${draft ? 'mt-3' : 'mt-1'} text-xl font-semibold text-ink`}
          >
            {title}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {t(
              menuOnly
                ? showsMenu
                  ? 'aiSetup.menuSaved'
                  : 'calories.plan.offer'
                : onlyAnswer
                  ? 'aiSetup.review.noPlanHint'
                  : draft
                    ? 'aiSetup.review.hint'
                    : 'aiSetup.quick.hint',
            )}
          </p>
        </div>

        {menu ? (
          <AiSetupMenu
            language={language}
            build={buildMenu}
            again={menuAgain}
            onAgainChange={setMenuAgain}
            initialPeriod={period}
            topics={draft ? undefined : topicTiles}
            onBack={() => setMenu(false)}
            calculating={calculating}
            onCalculatingChange={setCalculating}
          />
        ) : (
          <>
            {/* The plan starts at the top. */}
            <div
              key={draft ? 'review' : building ? 'building' : 'form'}
              ref={bodyRef}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6"
            >
              {draft?.cannot?.length || draft?.wantsMenu ? (
                <div className="mb-5 space-y-2">
                  {draft.cannot?.length ? (
                    <div className="rounded-2xl bg-amber-500/10 px-4 py-3 ring-1 ring-amber-500/40">
                      <p className="text-sm font-semibold text-ink">{t('aiSetup.review.cannot')}</p>
                      <ul className="mt-1 space-y-1 text-sm text-ink">
                        {draft.cannot.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {draft.wantsMenu ? (
                    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-brand-500/[0.07] px-4 py-3 ring-1 ring-brand-500/25">
                      <UtensilsCrossed className="h-5 w-5 shrink-0 text-brand-500" aria-hidden />
                      <p className="min-w-0 flex-1 basis-52 text-sm text-ink">
                        {t(hasNutrition ? 'aiSetup.review.menu' : 'aiSetup.review.menuOff')}
                      </p>
                      {hasNutrition ? (
                        <Button type="button" size="sm" className="!w-auto" onClick={openMenu}>
                          {t('aiSetup.review.menuOpen')}
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
              {startsLater ? (
                <p className="mb-5 rounded-2xl bg-brand-500/[0.07] px-4 py-3 text-sm text-ink ring-1 ring-brand-500/25">
                  {t('aiSetup.start.later', { date: formatDayMonth(draft.from, language) })}
                </p>
              ) : null}
              {onlyAnswer ? null : draft ? (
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
                  {/* On top, so the keyboard never covers it and the phone has nothing to move. */}
                  <div>
                    <div className="relative" data-voice-field>
                      <textarea
                        aria-label={title}
                        value={quickText}
                        maxLength={QUICK_MAX}
                        rows={3}
                        onChange={(event) => changeText(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                            event.preventDefault();
                            void onBuild();
                          }
                        }}
                        placeholder={t('aiSetup.quick.placeholder')}
                        className="block min-h-32 w-full resize-y rounded-xl border border-line bg-panel px-3 py-2.5 pr-14 text-sm text-ink outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-200"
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
                            speech.start('quick', quickText, changeText, element);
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
                      <p
                        className="mt-1.5 flex items-center gap-2 text-xs text-muted"
                        role="status"
                      >
                        {speech.ready ? <VoiceBars /> : null}
                        {speech.ready ? t('aiSetup.listening') : t('aiSetup.micStarting')}
                      </p>
                    ) : null}
                  </div>
                  {topic ? (
                    <p className="!mt-2 text-sm text-brand-500" role="status">
                      {t('aiSetup.quick.gets', { what: t(`aiSetup.quick.topics.${topic}.gets`) })}
                    </p>
                  ) : null}
                  {topicTiles}
                  {periodSwitch}
                  {startPicker}
                  <p className="flex items-start gap-1.5 text-xs text-muted">
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                    {t('aiSetup.privacy')}
                  </p>
                  <button
                    type="button"
                    className="!mt-2 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted transition hover:text-ink"
                    onClick={() => {
                      speech.stop();
                      setClearing(true);
                    }}
                  >
                    <Eraser className="h-4 w-4" aria-hidden />
                    {t('clear.fromAi')}
                  </button>
                  {clearing ? (
                    <ClearDialog
                      initialSections={['tasks']}
                      initialDate={start || today}
                      initialMode={period}
                      onClose={() => setClearing(false)}
                    />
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
                      className={onlyAnswer ? 'flex-1 sm:flex-none' : '!w-auto shrink-0'}
                      onClick={() => setDraft(null)}
                      disabled={busy}
                    >
                      {t('aiSetup.review.edit')}
                    </Button>
                    {onlyAnswer ? null : (
                      <Button
                        type="button"
                        className="flex-1 sm:flex-none"
                        isLoading={saving}
                        disabled={planIsEmpty(draft)}
                        onClick={() => void onApprove()}
                      >
                        ✓ {t('aiSetup.review.approve')}
                      </Button>
                    )}
                  </>
                ) : (
                  <Button
                    type="button"
                    className="flex-1 sm:ml-auto sm:flex-none"
                    isLoading={building}
                    disabled={!wish}
                    onClick={() => void onBuild()}
                  >
                    <Sparkles className="h-4 w-4" aria-hidden />
                    {t('aiSetup.build')}
                  </Button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
