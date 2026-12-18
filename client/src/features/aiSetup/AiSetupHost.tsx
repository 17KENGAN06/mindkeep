import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AI_SETUP_QUERY,
  AI_SETUP_WELCOME,
  AiSetupContext,
  setWelcomePending,
  welcomePending,
  type AiSetupOpenOptions,
} from '@/features/aiSetup/aiSetupContext';
import { AiSetupDialog } from '@/features/aiSetup/AiSetupDialog';
import { AiSetupTour } from '@/features/aiSetup/AiSetupTour';
import {
  fullTour,
  tourAfterSetup,
  type AiSetupTourState,
} from '@/features/aiSetup/aiSetupTourState';
import { useAuth } from '@/features/auth/useAuth';
import { isAppModule, selectedModules } from '@/config/appModules';

/**
 * Holds the AI setup dialog and the tour, for every dashboard page.
 * `?aiSetup=1` in the URL opens the dialog on arrival. `?aiSetup=welcome` comes from the onboarding
 * quiz: a new account first gets the tour of the sections it picked, then AI setup (step 2 of 2).
 */
export function AiSetupHost({ children }: { children: ReactNode }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [options, setOptions] = useState<AiSetupOpenOptions | null>(null);
  const [tour, setTour] = useState<AiSetupTourState | null>(null);
  const { user } = useAuth();

  // Open once from the URL (adjusted during render), then drop the parameter so a reload
  // does not reopen it.
  // The welcome also comes from a session flag: the route guard can reach /dashboard first and
  // drop the parameter (see setWelcomePending).
  const fromUrl = searchParams.get(AI_SETUP_QUERY);
  const welcome = fromUrl === AI_SETUP_WELCOME || welcomePending();
  if ((fromUrl || welcome) && !options && !tour) {
    if (welcome) setTour({ ...fullTour(selectedModules(user)), then: 'welcome' });
    else setOptions({});
  }
  // Started: forget the flag, so a reload or a later visit does not start it again.
  useEffect(() => {
    if (tour?.then === 'welcome') setWelcomePending(false);
  }, [tour?.then]);
  useEffect(() => {
    // The welcome tour leaves for its first section page, which drops the parameter anyway;
    // replacing the URL here as well would pull the page back to the dashboard.
    if (!fromUrl || tour?.then === 'welcome') return;
    const next = new URLSearchParams(searchParams);
    next.delete(AI_SETUP_QUERY);
    setSearchParams(next, { replace: true });
  }, [fromUrl, searchParams, setSearchParams, tour?.then]);

  const openAiSetup = useCallback((next?: AiSetupOpenOptions) => {
    setTour(null);
    setOptions(next ?? {});
  }, []);
  const startTour = useCallback(() => {
    setOptions(null);
    setTour(fullTour(selectedModules(user)));
  }, [user]);
  const value = useMemo(() => ({ openAiSetup, startTour }), [openAiSetup, startTour]);
  const close = useCallback(() => setOptions(null), []);
  const changeTour = useCallback(
    (next: AiSetupTourState | null) => {
      // A new account goes on to AI setup once the tour is over, whether finished or closed.
      if (next === null && tour?.then === 'welcome') setOptions({ welcome: true, period: 'month' });
      setTour(next);
    },
    [tour],
  );

  return (
    <AiSetupContext.Provider value={value}>
      {children}
      <AiSetupDialog
        open={options !== null}
        focus={options?.focus}
        initialPeriod={options?.period}
        welcome={options?.welcome}
        onClose={close}
        onSaved={(result) => {
          setOptions(null);
          // The account's sections after Approve (it may have just switched some on).
          const enabled =
            result.enabledModules && result.enabledModules.length > 0
              ? result.enabledModules.filter(isAppModule)
              : selectedModules(user);
          setTour(tourAfterSetup(result, enabled));
        }}
      />
      {tour ? <AiSetupTour tour={tour} onChange={changeTour} /> : null}
    </AiSetupContext.Provider>
  );
}
