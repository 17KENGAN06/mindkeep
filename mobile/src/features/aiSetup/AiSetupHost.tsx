import { useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { NavigationContainerRefContext } from '@react-navigation/native';
import { selectedModules } from '../../config/appModules';
import { useAuth } from '../auth/useAuth';
import { AiSetupContext, type AiSetupOpenOptions } from './aiSetupContext';
import { AiSetupSheet } from './AiSetupSheet';
import { AiSetupTour } from './AiSetupTour';
import {
  fullTour,
  hintTour,
  hintsDue,
  hintsLeft,
  loadHintsSeen,
  markHintsSeen,
  tourAfterSetup,
  type AiSetupTourState,
} from './aiSetupTourState';

/** Name of the screen in front, whichever tab or stack it is in. */
function useCurrentScreen(): string | undefined {
  const container = useContext(NavigationContainerRefContext);
  const [screen, setScreen] = useState<string>();
  useEffect(() => {
    if (!container) return undefined;
    const update = () => setScreen(container.getCurrentRoute()?.name);
    update();
    return container.addListener('state', update);
  }, [container]);
  return screen;
}

/**
 * Holds AI setup and the tour for the whole app (site: AiSetupHost). A new account gets no tour at
 * sign-up: each section shows up to three short hints the first time it is opened.
 */
export function AiSetupHost({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [options, setOptions] = useState<AiSetupOpenOptions | null>(null);
  const [tour, setTour] = useState<AiSetupTourState | null>(null);
  const screen = useCurrentScreen();
  const userId = user?.id;

  // Which hints were already shown is read from the phone's storage first.
  const [hintsFor, setHintsFor] = useState<string | null>(null);
  useEffect(() => {
    if (!userId) return undefined;
    let alive = true;
    void loadHintsSeen(userId).then(() => {
      if (alive) setHintsFor(userId);
    });
    return () => {
      alive = false;
    };
  }, [userId]);

  if (hintsLeft(tour, screen)) setTour(null);
  const due =
    tour || options || !userId || hintsFor !== userId ? null : hintsDue(user, screen, selectedModules(user));
  useEffect(() => {
    if (!due || !userId) return undefined;
    // Let the screen settle first, so the hint lands on what the person is already looking at.
    const timer = setTimeout(() => {
      markHintsSeen(userId, [due]);
      setTour(hintTour(due));
    }, 800);
    return () => clearTimeout(timer);
  }, [due, userId]);

  const openAiSetup = useCallback((next?: AiSetupOpenOptions) => {
    setTour(null);
    setOptions(next ?? {});
  }, []);
  const startTour = useCallback(() => {
    setOptions(null);
    const full = fullTour(selectedModules(user));
    // The full tour covers the hints.
    if (user) markHintsSeen(user.id, full.steps);
    setTour(full);
  }, [user]);
  const value = useMemo(() => ({ openAiSetup, startTour }), [openAiSetup, startTour]);

  return (
    <AiSetupContext.Provider value={value}>
      {children}
      <AiSetupSheet
        visible={options !== null}
        initialIdeas={options?.ideas}
        initialPeriod={options?.period}
        onClose={() => setOptions(null)}
        onSaved={(result) => {
          setOptions(null);
          setTour(tourAfterSetup(result));
        }}
      />
      {tour ? <AiSetupTour tour={tour} onChange={setTour} /> : null}
    </AiSetupContext.Provider>
  );
}
