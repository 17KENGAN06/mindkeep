import { createContext, useContext } from 'react';
import type { AiSetupModule, AiSetupPeriod } from '@/types/aiSetup';

export type AiSetupOpenOptions = {
  /** Section whose field gets the focus first (e.g. "tasks" from the Tasks page). */
  focus?: AiSetupModule;
  period?: AiSetupPeriod;
  /** Right after the onboarding quiz: full screen, "step 2 of 2". */
  welcome?: boolean;
};

export type AiSetupContextValue = {
  openAiSetup: (options?: AiSetupOpenOptions) => void;
  /** The guided tour of every switched-on section. */
  startTour: () => void;
};

export const AiSetupContext = createContext<AiSetupContextValue | null>(null);

/** Opens the AI setup dialog from any page of the dashboard. */
export function useAiSetup(): AiSetupContextValue {
  const value = useContext(AiSetupContext);
  if (!value) throw new Error('useAiSetup must be used inside AiSetupHost');
  return value;
}

/** Search param that opens AI setup on arrival; `welcome` is the onboarding quiz's second step. */
export const AI_SETUP_QUERY = 'aiSetup';
export const AI_SETUP_WELCOME = 'welcome';
