import { apiClient } from '@/api/client';
import type {
  AiSetupApplyPayload,
  AiSetupApplyResult,
  AiSetupDraft,
  AiSetupPreviewPayload,
} from '@/types/aiSetup';

export const aiSetupApi = {
  /** Draft plan from the person's text. Saves nothing; the AI may take a while. */
  preview: (payload: AiSetupPreviewPayload) =>
    apiClient.post<AiSetupDraft>('/api/ai-setup/preview', payload, { timeoutMs: 75_000 }),
  /** Approve: writes the (edited) plan to the account in one go. */
  apply: (payload: AiSetupApplyPayload) =>
    apiClient.post<AiSetupApplyResult>('/api/ai-setup/apply', payload, { timeoutMs: 30_000 }),
};
