import { createContext, useContext } from 'react';
import type { AiTopic } from '@/features/aiSetup/aiSetupTopics';
import type { AiSetupPeriod } from '@/types/aiSetup';

export type AiSetupOpenOptions = {
  /** Its example is already in the field when it opens. */
  topic?: AiTopic;
  period?: AiSetupPeriod;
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

/** Search param that opens AI setup on arrival. */
export const AI_SETUP_QUERY = 'aiSetup';
