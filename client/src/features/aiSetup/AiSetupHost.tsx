import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AI_SETUP_QUERY,
  AI_SETUP_WELCOME,
  AiSetupContext,
  type AiSetupOpenOptions,
} from '@/features/aiSetup/aiSetupContext';
import { AiSetupDialog } from '@/features/aiSetup/AiSetupDialog';
import { AiSetupTour } from '@/features/aiSetup/AiSetupTour';
import { tourFor, type AiSetupTourState } from '@/features/aiSetup/aiSetupTourState';

/**
 * Holds the AI setup dialog and the tour that follows Approve, for every dashboard page.
 * `?aiSetup=1` in the URL opens the dialog on arrival (the onboarding quiz sends new users here).
 */
export function AiSetupHost({ children }: { children: ReactNode }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [options, setOptions] = useState<AiSetupOpenOptions | null>(null);
  const [tour, setTour] = useState<AiSetupTourState | null>(null);

  // Open once from the URL (adjusted during render), then drop the parameter so a reload
  // does not reopen it.
  const fromUrl = searchParams.get(AI_SETUP_QUERY);
  if (fromUrl && !options) {
    setOptions(fromUrl === AI_SETUP_WELCOME ? { welcome: true, period: 'month' } : {});
  }
  useEffect(() => {
    if (!fromUrl) return;
    const next = new URLSearchParams(searchParams);
    next.delete(AI_SETUP_QUERY);
    setSearchParams(next, { replace: true });
  }, [fromUrl, searchParams, setSearchParams]);

  const openAiSetup = useCallback((next?: AiSetupOpenOptions) => {
    setTour(null);
    setOptions(next ?? {});
  }, []);
  const value = useMemo(() => ({ openAiSetup }), [openAiSetup]);
  const close = useCallback(() => setOptions(null), []);

  return (
    <AiSetupContext.Provider value={value}>
      {children}
      <AiSetupDialog
        open={options !== null}
        focus={options?.focus}
        initialPeriod={options?.period}
        welcome={options?.welcome}
        onClose={close}
        onSaved={(result, modules) => {
          setOptions(null);
          if (modules.length > 0) setTour(tourFor(result, modules));
        }}
      />
      {tour ? <AiSetupTour tour={tour} onChange={setTour} /> : null}
    </AiSetupContext.Provider>
  );
}
