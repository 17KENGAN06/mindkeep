import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { isAppModule, selectedModules } from '../../config/appModules';
import { useAuth } from '../auth/useAuth';
import { AiSetupContext, type AiSetupOpenOptions } from './aiSetupContext';
import { AiSetupSheet } from './AiSetupSheet';
import { AiSetupTour } from './AiSetupTour';
import { fullTour, takeWelcomePending, tourAfterSetup, type AiSetupTourState } from './aiSetupTourState';

/**
 * Holds AI setup and the tour for the whole app (site: AiSetupHost). A new account arrives from
 * onboarding with the tour of the sections it picked; when that ends or is closed, AI setup opens
 * as step 2 of 2.
 */
export function AiSetupHost({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [options, setOptions] = useState<AiSetupOpenOptions | null>(null);
  const [tour, setTour] = useState<AiSetupTourState | null>(null);

  useEffect(() => {
    if (takeWelcomePending()) setTour({ ...fullTour(selectedModules(user)), then: 'welcome' });
    // Once, when the app tabs first appear after onboarding.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openAiSetup = useCallback((next?: AiSetupOpenOptions) => {
    setTour(null);
    setOptions(next ?? {});
  }, []);
  const startTour = useCallback(() => {
    setOptions(null);
    setTour(fullTour(selectedModules(user)));
  }, [user]);
  const value = useMemo(() => ({ openAiSetup, startTour }), [openAiSetup, startTour]);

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
      <AiSetupSheet
        visible={options !== null}
        focus={options?.focus}
        initialPeriod={options?.period}
        welcome={options?.welcome}
        onClose={() => setOptions(null)}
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
