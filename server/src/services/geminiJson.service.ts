import { env } from '@/config/env.js';
import { logger } from '@/config/logger.js';
import { AppError } from '@/utils/AppError.js';

/**
 * Text-only Gemini call that must answer with one JSON object. Shared by the AI task planner
 * and AI setup. The API key stays on the server; the caller validates the returned JSON.
 */

const GEMINI_TIMEOUT_MS = 30_000;
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash'];

export type GeminiJsonErrors = {
  /** Code for a failed or unreadable answer (502 / 504). */
  failedCode: string;
  failedMessage: string;
  /** Code when the key is missing or refused (503). */
  unavailableCode: string;
  unavailableMessage: string;
  /** Prefix for log lines, e.g. "Task planner". */
  logLabel: string;
};

function fail(errors: GeminiJsonErrors, statusCode: number): never {
  throw new AppError(errors.failedMessage, { statusCode, code: errors.failedCode });
}

function unavailable(errors: GeminiJsonErrors): never {
  throw new AppError(errors.unavailableMessage, { statusCode: 503, code: errors.unavailableCode });
}

function unwrapJsonText(text: string): string {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const inner = fence?.[1]?.trim() ?? text.trim();
  const object = inner.match(/\{[\s\S]*\}/);
  return object?.[0] ?? inner;
}

/** The JSON object in a Gemini generateContent response (thought parts skipped). */
export function extractGeminiJsonText(data: unknown, errors: GeminiJsonErrors): unknown {
  const candidate = (
    data as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
    }
  )?.candidates?.[0];
  const text = (candidate?.content?.parts ?? [])
    .filter((part) => !part.thought && typeof part.text === 'string')
    .map((part) => part.text)
    .join('\n')
    .trim();
  if (!text) fail(errors, 502);
  try {
    return JSON.parse(unwrapJsonText(text));
  } catch {
    fail(errors, 502);
  }
}

function geminiModels(): string[] {
  const preferred = env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  return [...new Set([preferred, ...FALLBACK_GEMINI_MODELS])];
}

async function callGemini(
  model: string,
  key: string,
  prompt: string,
  thinkingOff: boolean,
  errors: GeminiJsonErrors,
): Promise<{ ok: true; payload: unknown } | { ok: false; status: number; googleStatus?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
  const generationConfig: Record<string, unknown> = {
    temperature: 0.1,
    responseMimeType: 'application/json',
  };
  if (thinkingOff) generationConfig.thinkingConfig = { thinkingBudget: 0 };

  let response: Response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig,
        }),
      },
    );
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') fail(errors, 504);
    fail(errors, 502);
  } finally {
    clearTimeout(timer);
  }

  const body = (await response.json().catch(() => null)) as unknown;
  if (response.ok) return { ok: true, payload: body };

  const error = (body as { error?: { status?: string; message?: string } } | null)?.error;
  logger.warn(`${errors.logLabel} Gemini rejected`, {
    model,
    http: response.status,
    status: error?.status,
    message: error?.message?.slice(0, 180),
  });
  return { ok: false, status: response.status, googleStatus: error?.status };
}

/** Ask Gemini (with model fallbacks) and return the parsed JSON object of its answer. */
export async function requestGeminiJson(
  prompt: string,
  errors: GeminiJsonErrors,
): Promise<unknown> {
  const key = env.GEMINI_API_KEY;
  if (!key) unavailable(errors);

  let sawAuthFailure = false;
  let lastFailure: { status: number; googleStatus?: string } | null = null;
  for (const model of geminiModels()) {
    for (const thinkingOff of [true, false]) {
      const result = await callGemini(model, key, prompt, thinkingOff, errors);
      if (result.ok) return extractGeminiJsonText(result.payload, errors);

      lastFailure = result;
      if (result.status === 401 || result.status === 403) {
        sawAuthFailure = true;
        break;
      }
      if (result.status === 404 || result.googleStatus === 'NOT_FOUND') break;
      if (result.status === 429) {
        throw new AppError('Too many requests. Please try again later.', {
          statusCode: 429,
          code: 'RATE_LIMITED',
        });
      }
    }
  }

  if (sawAuthFailure) unavailable(errors);
  logger.warn(`${errors.logLabel} Gemini exhausted models`, lastFailure ?? {});
  fail(errors, 502);
}
