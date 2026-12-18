import { createContext, useContext } from 'react';
import type { AiSetupModule, AiSetupPeriod } from '../../types/aiSetup';

export type AiSetupOpenOptions = {
  /** Section that is picked even if switched off (e.g. opened from the Tasks screen). */
  focus?: AiSetupModule;
  period?: AiSetupPeriod;
  /** Right after onboarding: "step 2 of 2". */
  welcome?: boolean;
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
