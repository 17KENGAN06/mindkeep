import { Check, CheckSquare, GraduationCap, NotebookPen, Repeat, Utensils, Wallet } from 'lucide-react';
import { AI_SETUP_QUERY, AI_SETUP_WELCOME, setWelcomePending } from '@/features/aiSetup/aiSetupContext';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BrandLockup } from '@/components/brand/BrandLockup';
import { Button } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { APP_MODULES, type AppModule } from '@/config/appModules';
import { mapAuthError } from '@/features/auth/mapAuthError';
import { useAuth } from '@/features/auth/useAuth';

const MODULE_ICONS: Record<AppModule, typeof CheckSquare> = {
  tasks: CheckSquare,
  review: GraduationCap,
  finance: Wallet,
  habits: Repeat,
  notes: NotebookPen,
  nutrition: Utensils,
};

/** One screen: tick the sections you want, then start. Tasks are ticked to begin with. */
export function OnboardingPage() {
  const { t } = useTranslation();
  const { completeOnboarding, logout } = useAuth();
  const navigate = useNavigate();
  const [picked, setPicked] = useState<AppModule[]>(['tasks']);
  const [macros, setMacros] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const allPicked = picked.length === APP_MODULES.length;

  const toggle = (module: AppModule) => {
    setError(null);
    if (module === 'nutrition' && picked.includes(module)) setMacros(false);
    setPicked((current) =>
      current.includes(module)
        ? current.filter((item) => item !== module)
        : APP_MODULES.filter((item) => item === module || current.includes(item)),
    );
  };

  const onFinish = async () => {
    if (picked.length === 0) {
      setError(t('onboarding.needOne'));
      return;
    }
    setBusy(true);
    setError(null);
    // Before saving: the guard may redirect to the dashboard before the navigate below runs.
    setWelcomePending(true);
    try {
      await completeOnboarding(picked, picked.includes('nutrition') ? macros : undefined);
      // New accounts get the tour of the picked sections, then AI setup (they can close both).
      void navigate(`/dashboard?${AI_SETUP_QUERY}=${AI_SETUP_WELCOME}`, { replace: true });
    } catch (caught) {
      setWelcomePending(false);
      setError(mapAuthError(caught, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-surface md:flex md:items-center md:justify-center md:bg-ink/55 md:p-6 md:backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        className="flex min-h-dvh w-full flex-col overflow-y-auto bg-surface px-5 py-6 sm:px-8 md:min-h-0 md:max-h-[92dvh] md:max-w-2xl md:rounded-[2rem] md:border md:border-line md:p-8 md:shadow-[0_28px_80px_rgba(0,0,0,0.28)]"
      >
        <div className="flex items-center justify-between gap-3">
          <BrandLockup size="sm" to="" className="min-w-0" />
          <button
            type="button"
            className="text-sm font-medium text-muted hover:text-ink"
            onClick={() => void logout()}
          >
            {t('nav.logout')}
          </button>
        </div>

        <p className="mt-7 font-display text-xs tracking-[0.24em] text-brand-500 uppercase">
          {t('onboarding.eyebrow')} · {t('onboarding.progress', { current: 1, total: 2 })}
        </p>
        <h1
          id="onboarding-title"
          className="font-display mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
        >
          {t('onboarding.introTitle')}
        </h1>
        <p className="mt-2 text-base leading-relaxed text-muted">{t('onboarding.pickBody')}</p>

        <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
          {APP_MODULES.map((module) => {
            const Icon = MODULE_ICONS[module];
            const on = picked.includes(module);
            return (
              <button
                key={module}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(module)}
                className={`group flex items-center gap-3 rounded-2xl px-3.5 py-3 text-left ring-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                  on
                    ? 'bg-brand-500/[0.08] ring-2 ring-brand-500'
                    : 'bg-panel ring-line hover:-translate-y-0.5 hover:shadow-md hover:ring-brand-500/35'
                }`}
              >
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition ${
                    on ? 'bg-brand-500 text-on-brand' : 'bg-brand-500/12 text-brand-500'
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink">
                    {t(`onboarding.modules.${module}.title`)}
                  </span>
                  <span className="mt-0.5 block text-xs leading-snug text-muted">
                    {t(`onboarding.short.${module}`)}
                  </span>
                </span>
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ring-1 transition ${
                    on ? 'bg-brand-500 text-on-brand ring-brand-500' : 'text-transparent ring-line'
                  }`}
                  aria-hidden
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
              </button>
            );
          })}
        </div>

        {picked.includes('nutrition') ? (
          <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-2xl border border-line px-4 py-3">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-line accent-brand-500"
              checked={macros}
              onChange={(event) => setMacros(event.target.checked)}
            />
            <span>
              <span className="block text-sm font-medium text-ink">
                {t('onboarding.nutritionMacros.title')}
              </span>
              <span className="mt-1 block text-sm text-muted">{t('onboarding.nutritionMacros.text')}</span>
            </span>
          </label>
        ) : null}

        <ErrorMessage message={error ?? undefined} />

        <div className="mt-auto flex flex-col-reverse items-stretch gap-3 pt-8 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            className="text-sm font-semibold text-brand-500 hover:text-brand-400 disabled:opacity-50"
            disabled={allPicked}
            onClick={() => {
              setError(null);
              setPicked([...APP_MODULES]);
            }}
          >
            {t('onboarding.selectAll')}
          </button>
          <Button
            type="button"
            className="w-full sm:w-auto sm:min-w-56"
            isLoading={busy}
            disabled={picked.length === 0}
            onClick={() => void onFinish()}
          >
            {t('onboarding.start', { count: picked.length })}
          </Button>
        </div>
      </div>
    </div>
  );
}
