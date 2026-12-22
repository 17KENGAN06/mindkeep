import { createContext, useContext } from 'react';
import type { AiSetupPeriod } from '../../types/aiSetup';

export type AiSetupOpenOptions = {
  /** Ideas that are already picked when it opens. */
  ideas?: string[];
  period?: AiSetupPeriod;
};

export type AiSetupContextValue = {
  openAiSetup: (options?: AiSetupOpenOptions) => void;
  /** The guided tour of every switched-on section. */
  startTour: () => void;
};

export const AiSetupContext = createContext<AiSetupContextValue | null>(null);

/** Opens AI setup or the tour from any screen inside the app tabs. */
export function useAiSetup(): AiSetupContextValue {
  const value = useContext(AiSetupContext);
  if (!value) throw new Error('useAiSetup must be used inside AiSetupHost');
  return value;
}
