import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mic, Sparkles, Square, Trash2 } from 'lucide-react';
import { ApiError } from '@/api/client';
import { dailyTasksApi, type PlannedTask } from '@/api/dailyTasks';
import { Button } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { Textarea } from '@/components/ui/Textarea';
import { useAuth } from '@/features/auth/useAuth';
import { isProAccount, mutationErrorMessage } from '@/features/billing/planLimit';
import { useBatchCreateDailyTasks } from '@/features/tasks/useDailyTasks';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import type { AppLanguage } from '@/i18n';
import { formatDayMonth, formatMonthTitle, shiftDateKey, weekdayShort } from '@/utils/date';

export type PlannerPeriod = 'day' | 'week' | 'month';

type TaskPlannerDialogProps = {
  open: boolean;
  /** The day the user is looking at; the week and month are the ones that hold it. */
  anchorDate: string;
  initialPeriod: PlannerPeriod;
  onClose: () => void;
  /** Called after the tasks are saved, with the first saved day. */
  onSaved?: (firstDate: string) => void;
};

type Row = PlannedTask & { key: number };

/* Browser speech recognition (Chrome, Edge, Safari). Not in TypeScript's DOM types. */
type SpeechResultList = ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { resultIndex: number; results: SpeechResultList }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function speechRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const SPEECH_LOCALE: Record<AppLanguage, string> = {
  ru: 'ru-RU',
  uk: 'uk-UA',
  en: 'en-US',
  fi: 'fi-FI',
  de: 'de-DE',
  es: 'es-ES',
  fr: 'fr-FR',
  it: 'it-IT',
  pl: 'pl-PL',
};

/** Monday of the week that holds `dateKey`. */
function weekStart(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const weekday = new Date(Date.UTC(year!, month! - 1, day!, 12)).getUTCDay();
  return shiftDateKey(dateKey, -((weekday + 6) % 7));
}

function plannerRange(period: PlannerPeriod, anchor: string): { from: string; to: string } {
  if (period === 'day') return { from: anchor, to: anchor };
  if (period === 'week') {
    const from = weekStart(anchor);
    return { from, to: shiftDateKey(from, 6) };
  }
  const [year, month] = anchor.split('-').map(Number);
  const last = new Date(Date.UTC(year!, month!, 0, 12)).getUTCDate();
  const prefix = anchor.slice(0, 8);
  return { from: `${prefix}01`, to: `${prefix}${String(last).padStart(2, '0')}` };
}

function plannerErrorKey(error: unknown): string {
  const code = error instanceof ApiError ? error.code : null;
  switch (code) {
    case 'RATE_LIMITED':
      return 'tasks.ai.errors.rateLimited';
    case 'TASK_PLANNER_UNAVAILABLE':
      return 'tasks.ai.errors.unavailable';
    case 'TASK_PLANNER_PLAN_REQUIRED':
      return 'tasks.ai.planRequired';
    default:
      return 'tasks.ai.errors.failed';
  }
}

export function TaskPlannerDialog({
  open,
  anchorDate,
  initialPeriod,
  onClose,
  onSaved,
}: TaskPlannerDialogProps) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const navigate = useNavigate();
  const { user } = useAuth();
  const allowed = isProAccount(user);
  const batchCreate = useBatchCreateDailyTasks();

  const [period, setPeriod] = useState<PlannerPeriod>(initialPeriod);
  const [text, setText] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [planning, setPlanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const speechSupported = speechRecognition() !== null;

  // Start fresh each time the dialog opens (adjusted during render).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setPeriod(initialPeriod);
      setText('');
      setRows(null);
      setError(null);
    }
  }

  const stopListening = () => {
    recognitionRef.current?.stop();
  };

  // Stop the microphone when the dialog closes or unmounts.
  useEffect(() => {
    if (open) return undefined;
    recognitionRef.current?.abort();
    return undefined;
  }, [open]);
  useEffect(() => () => recognitionRef.current?.abort(), []);

  useLockBodyScroll(open);
  if (!open) return null;

  const range = plannerRange(period, anchorDate);
  const rangeLabel =
    period === 'day'
      ? `${weekdayShort(Number(range.from.slice(0, 4)), Number(range.from.slice(5, 7)), Number(range.from.slice(8, 10)), language)}, ${formatDayMonth(range.from, language)}`
      : period === 'week'
        ? `${formatDayMonth(range.from, language)} – ${formatDayMonth(range.to, language)}`
        : formatMonthTitle(Number(range.from.slice(0, 4)), Number(range.from.slice(5, 7)), language);

  const startListening = () => {
    const Ctor = speechRecognition();
    if (!Ctor) return;
    setError(null);
    const recognition = new Ctor();
    recognition.lang = SPEECH_LOCALE[language] ?? 'en-US';
    recognition.continuous = true;
    recognition.interimResults = false;
    const before = text.trim();
    let heard = '';
    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i]!;
        if (result.isFinal) heard = `${heard} ${result[0]?.transcript ?? ''}`.trim();
      }
      setText([before, heard].filter(Boolean).join(' ').slice(0, 1000));
    };
    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError(t('tasks.ai.errors.micDenied'));
      }
    };
    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  const onPlan = async () => {
    stopListening();
    const request = text.trim();
    if (!request) {
      setError(t('tasks.ai.errors.empty'));
      return;
    }
    setError(null);
    setPlanning(true);
    try {
      const result = await dailyTasksApi.aiPlan({ text: request, ...range });
      if (result.pastPeriod) {
        setError(t('tasks.ai.errors.pastPeriod'));
        return;
      }
      if (result.tasks.length === 0) {
        setError(t('tasks.ai.errors.noTasks'));
        return;
      }
      setRows(result.tasks.map((task, index) => ({ ...task, key: index })));
    } catch (planError) {
      setError(t(plannerErrorKey(planError)));
    } finally {
      setPlanning(false);
    }
  };

  const onSave = async () => {
    if (!rows || rows.length === 0) return;
    const tasks = rows
      .map(({ key: _key, ...task }) => ({ ...task, title: task.title.trim() }))
      .filter((task) => task.title && task.minutes >= 1);
    if (tasks.length === 0) return;
    setError(null);
    try {
      await batchCreate.mutateAsync(tasks);
      onSaved?.(tasks.map((task) => task.date).sort()[0]!);
      onClose();
    } catch (saveError) {
      setError(mutationErrorMessage(saveError, t));
    }
  };

  const updateRow = (key: number, change: Partial<PlannedTask>) =>
    setRows((current) => current?.map((row) => (row.key === key ? { ...row, ...change } : row)) ?? null);

  const busy = planning || batchCreate.isPending;

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/40 p-4 overscroll-none sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-planner-title"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-panel p-5 shadow-lg"
      >
        <div className="shrink-0">
          <h2 id="task-planner-title" className="flex items-center gap-2 text-lg font-semibold text-ink">
            <Sparkles className="h-5 w-5 text-brand-500" aria-hidden />
            {t('tasks.ai.title')}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {rows ? t('tasks.ai.previewHint') : t('tasks.ai.hint')}
          </p>
        </div>

        <div className="mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
          {!allowed ? (
            <div className="rounded-2xl bg-brand-50/40 p-4 ring-1 ring-line">
              <p className="text-sm text-ink">{t('tasks.ai.planRequired')}</p>
              <Button
                type="button"
                className="mt-3 !w-auto px-4 py-2 text-sm"
                onClick={() => {
                  onClose();
                  void navigate('/plans');
                }}
              >
                {t('tasks.ai.seePlans')}
              </Button>
            </div>
          ) : rows ? (
            <ul className="space-y-2">
              {rows.map((row) => (
                <li
                  key={row.key}
                  className="grid grid-cols-[4.5rem_1fr_5rem_auto] items-center gap-2 rounded-xl bg-brand-50/40 p-2 ring-1 ring-line"
                >
                  <span className="text-xs font-medium text-muted tabular-nums">
                    {weekdayShort(Number(row.date.slice(0, 4)), Number(row.date.slice(5, 7)), Number(row.date.slice(8, 10)), language)}
                    , {formatDayMonth(row.date, language)}
                  </span>
                  <div className="min-w-0">
                    <input
                      aria-label={t('tasks.taskTitle')}
                      className="w-full rounded-lg border border-line bg-panel px-2 py-1.5 text-sm text-ink outline-none focus:border-brand-400"
                      value={row.title}
                      maxLength={200}
                      onChange={(event) => updateRow(row.key, { title: event.target.value })}
                    />
                    {row.note ? <p className="mt-0.5 truncate text-xs text-muted">{row.note}</p> : null}
                  </div>
                  <label className="flex items-center gap-1 text-xs text-muted">
                    <input
                      aria-label={t('tasks.minutes')}
                      type="number"
                      min={1}
                      max={1440}
                      className="w-14 rounded-lg border border-line bg-panel px-1.5 py-1.5 text-sm text-ink tabular-nums outline-none focus:border-brand-400"
                      value={row.minutes}
                      onChange={(event) =>
                        updateRow(row.key, {
                          minutes: Math.min(1440, Math.max(1, Math.round(Number(event.target.value) || 1))),
                        })
                      }
                    />
                    {t('tasks.minShort')}
                  </label>
                  <button
                    type="button"
                    aria-label={t('tasks.ai.remove')}
                    className="rounded-full p-2 text-muted transition hover:bg-red-500/10 hover:text-red-500"
                    onClick={() => setRows((current) => current?.filter((item) => item.key !== row.key) ?? null)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <div className="space-y-2">
                <p className="text-sm font-medium text-ink">{t('tasks.ai.period')}</p>
                <div className="flex flex-wrap items-center gap-2">
                  {(['day', 'week', 'month'] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={period === option}
                      className={`min-h-10 rounded-full px-4 text-sm font-medium transition touch-manipulation ${
                        period === option
                          ? 'bg-brand-500 text-on-brand'
                          : 'bg-panel text-ink ring-1 ring-line hover:ring-brand-400'
                      }`}
                      onClick={() => setPeriod(option)}
                    >
                      {t(`tasks.ai.periods.${option}`)}
                    </button>
                  ))}
                  <span className="text-sm text-muted">{rangeLabel}</span>
                </div>
              </div>

              <div className="relative">
                <Textarea
                  id="task-planner-text"
                  label={t('tasks.ai.request')}
                  value={text}
                  maxLength={1000}
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                      event.preventDefault();
                      void onPlan();
                    }
                  }}
                  placeholder={t(`tasks.ai.placeholders.${period}`)}
                  className="min-h-32 pr-14"
                />
                {speechSupported ? (
                  <button
                    type="button"
                    aria-label={listening ? t('tasks.ai.stopVoice') : t('tasks.ai.voice')}
                    aria-pressed={listening}
                    title={listening ? t('tasks.ai.stopVoice') : t('tasks.ai.voice')}
                    className={`absolute right-3 bottom-3 grid h-10 w-10 place-items-center rounded-full transition ${
                      listening
                        ? 'animate-pulse bg-red-500 text-white'
                        : 'bg-brand-500/10 text-brand-500 hover:bg-brand-500/20'
                    }`}
                    onClick={() => (listening ? stopListening() : startListening())}
                  >
                    {listening ? <Square className="h-4 w-4" aria-hidden /> : <Mic className="h-5 w-5" aria-hidden />}
                  </button>
                ) : null}
              </div>
              {listening ? <p className="text-xs text-muted">{t('tasks.ai.listening')}</p> : null}
            </>
          )}
          <ErrorMessage message={error ?? undefined} />
        </div>

        <div className="mt-5 flex shrink-0 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {rows ? (
            <Button type="button" variant="secondary" onClick={() => setRows(null)} disabled={busy}>
              {t('tasks.ai.back')}
            </Button>
          ) : null}
          <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          {!allowed ? null : rows ? (
            <Button
              type="button"
              isLoading={batchCreate.isPending}
              disabled={rows.length === 0}
              onClick={() => void onSave()}
            >
              {t('tasks.ai.add', { count: rows.length })}
            </Button>
          ) : (
            <Button type="button" isLoading={planning} onClick={() => void onPlan()}>
              {t('tasks.ai.make')}
            </Button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
