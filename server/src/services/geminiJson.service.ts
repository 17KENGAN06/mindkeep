import { env } from '@/config/env.js';
import { logger } from '@/config/logger.js';
import { AppError } from '@/utils/AppError.js';

/**
 * Text-only Gemini call that must answer with one JSON object. Shared by the AI task planner
 * and AI setup. The API key stays on the server; the caller validates the returned JSON.
 */

/** One try. A stuck model gives way to the next one. */
const GEMINI_TIMEOUT_MS = 28_000;
/** All tries together; the apps wait 75 seconds. */
const GEMINI_TOTAL_MS = 65_000;
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_GEMINI_MODELS = ['gemini-3.6-flash', 'gemini-3.1-flash-lite'];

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

type GeminiFailure = {
  ok: false;
  reason: 'http' | 'timeout' | 'network' | 'unreadable';
  status: number;
  googleStatus?: string;
};

async function callGemini(
  model: string,
  key: string,
  prompt: string,
  thinkingOff: boolean,
  timeoutMs: number,
  errors: GeminiJsonErrors,
): Promise<{ ok: true; json: unknown } | GeminiFailure> {
  const generationConfig: Record<string, unknown> = {
    temperature: 0.1,
    responseMimeType: 'application/json',
  };
  if (thinkingOff) generationConfig.thinkingConfig = { thinkingBudget: 0 };

  const startedAt = Date.now();
  let response: Response;
  let body: unknown;
  try {
    // The signal also covers reading the body.
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        signal: AbortSignal.timeout(timeoutMs),
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig,
        }),
      },
    );
    const text = await response.text();
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  } catch (error) {
    const reason =
      error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
        ? 'timeout'
        : 'network';
    logger.warn(`${errors.logLabel} Gemini no answer`, {
      model,
      reason,
      ms: Date.now() - startedAt,
    });
    return { ok: false, reason, status: 0 };
  }

  if (response.ok) {
    try {
      return { ok: true, json: extractGeminiJsonText(body, errors) };
    } catch {
      // Never log the answer itself: it repeats what the person wrote.
      const answer = body as {
        candidates?: Array<{ finishReason?: string }>;
        promptFeedback?: { blockReason?: string };
      } | null;
      logger.warn(`${errors.logLabel} Gemini unreadable answer`, {
        model,
        finishReason: answer?.candidates?.[0]?.finishReason,
        blockReason: answer?.promptFeedback?.blockReason,
        ms: Date.now() - startedAt,
      });
      return { ok: false, reason: 'unreadable', status: response.status };
    }
  }

  const error = (body as { error?: { status?: string; message?: string } } | null)?.error;
  logger.warn(`${errors.logLabel} Gemini rejected`, {
    model,
    http: response.status,
    status: error?.status,
    message: error?.message?.slice(0, 180),
  });
  return { ok: false, reason: 'http', status: response.status, googleStatus: error?.status };
}

/**
 * Ask Gemini and return the parsed JSON object of its answer. A model that is busy, stuck,
 * out of quota or answers with broken JSON gives way to the next one.
 */
export async function requestGeminiJson(
  prompt: string,
  errors: GeminiJsonErrors,
): Promise<unknown> {
  const key = env.GEMINI_API_KEY;
  if (!key) unavailable(errors);

  const deadline = Date.now() + GEMINI_TOTAL_MS;
  let sawAuthFailure = false;
  let sawRateLimit = false;
  let lastFailure: GeminiFailure | null = null;
  for (const model of geminiModels()) {
    for (const thinkingOff of [true, false]) {
      const left = deadline - Date.now();
      if (left < 3_000) break;
      const result = await callGemini(
        model,
        key,
        prompt,
        thinkingOff,
        Math.min(GEMINI_TIMEOUT_MS, left),
        errors,
      );
      if (result.ok) return result.json;

      lastFailure = result;
      if (result.status === 401 || result.status === 403) sawAuthFailure = true;
      if (result.status === 429) sawRateLimit = true;
      // Only a refused request (400) can be cured by dropping the thinking setting.
      if (result.status !== 400) break;
    }
  }

  if (sawAuthFailure) unavailable(errors);
  if (sawRateLimit) {
    throw new AppError('Too many requests. Please try again later.', {
      statusCode: 429,
      code: 'RATE_LIMITED',
    });
  }
  logger.warn(`${errors.logLabel} Gemini exhausted models`, lastFailure ?? {});
  fail(errors, lastFailure?.reason === 'timeout' ? 504 : 502);
}
