import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import {
  AI_SETUP_QUERY,
  AiSetupContext,
  type AiSetupOpenOptions,
} from '@/features/aiSetup/aiSetupContext';
import { AiSetupDialog } from '@/features/aiSetup/AiSetupDialog';
import { AiSetupTour } from '@/features/aiSetup/AiSetupTour';
import {
  fullTour,
  hintTour,
  hintsDue,
  hintsLeft,
  markHintsSeen,
  tourAfterSetup,
  type AiSetupTourState,
} from '@/features/aiSetup/aiSetupTourState';
import { useAuth } from '@/features/auth/useAuth';
import { selectedModules } from '@/config/appModules';

/**
 * Holds the AI setup dialog and the tour, for every dashboard page.
 * `?aiSetup=1` in the URL opens the dialog on arrival. A new account gets no tour at sign-up:
 * each section shows up to three short hints the first time it is opened.
 */
export function AiSetupHost({ children }: { children: ReactNode }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [options, setOptions] = useState<AiSetupOpenOptions | null>(null);
  const [tour, setTour] = useState<AiSetupTourState | null>(null);
  const { user } = useAuth();
  const { pathname, hash } = useLocation();

  // Open once from the URL (adjusted during render), then drop the parameter so a reload
  // does not reopen it.
  const fromUrl = searchParams.get(AI_SETUP_QUERY);
  if (fromUrl && !options && !tour) setOptions({});
  useEffect(() => {
    if (!fromUrl) return;
    const next = new URLSearchParams(searchParams);
    next.delete(AI_SETUP_QUERY);
    setSearchParams(next, { replace: true });
  }, [fromUrl, searchParams, setSearchParams]);

  if (hintsLeft(tour, pathname)) setTour(null);
  // A link to one card of the page (a reminder, the menu): the person came for that card.
  const due = tour || options || hash ? null : hintsDue(user, pathname, selectedModules(user));
  const userId = user?.id;
  useEffect(() => {
    if (!due || !userId) return undefined;
    // Let the page settle first, so the hint lands on what the person is already looking at.
    const timer = window.setTimeout(() => {
      markHintsSeen(userId, [due]);
      setTour(hintTour(due));
    }, 700);
    return () => window.clearTimeout(timer);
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
  const close = useCallback(() => setOptions(null), []);

  return (
    <AiSetupContext.Provider value={value}>
      {children}
      <AiSetupDialog
        open={options !== null}
        initialTopic={options?.topic}
        initialPeriod={options?.period}
        onClose={close}
        onSaved={(result) => {
          setOptions(null);
          setTour(tourAfterSetup(result));
        }}
      />
      {tour ? <AiSetupTour tour={tour} onChange={setTour} /> : null}
    </AiSetupContext.Provider>
  );
}
