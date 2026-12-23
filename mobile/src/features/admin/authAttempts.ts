import type { AdminAuditAction, AdminAuditEvent } from '../../api/admin';

export type AttemptMethod = 'password' | 'register' | 'google' | 'apple';
export type AttemptOutcome = 'success' | 'failed' | 'unfinished';
type StepKind = 'step' | 'success' | 'failure';

/** One sign-in or sign-up attempt, built from the separate log steps (code sent, code typed in…). */
export type AuthAttempt = {
  kind: 'attempt';
  id: string;
  method: AttemptMethod;
  outcome: AttemptOutcome;
  /** Why the last failed step failed (WRONG_CODE…); kept on a later success too. */
  reason: string | null;
  /** A note worth showing: NEW_ACCOUNT, REVIEW_ACCOUNT. */
  note: string | null;
  /** Failed steps before the attempt ended (e.g. two wrong codes, then signed in). */
  failures: number;
  actor: AdminAuditEvent['actor'];
  emailDomain: string | null;
  client: string | null;
  audience: AdminAuditEvent['audience'];
  startedAt: string;
  endedAt: string;
  /** Oldest first. */
  events: AdminAuditEvent[];
};

/** Anything that is not a sign-in step (password changed, beta access…) stays a row of its own. */
export type OtherLogEntry = { kind: 'other'; id: string; endedAt: string; event: AdminAuditEvent };
export type AuthLogEntry = AuthAttempt | OtherLogEntry;

const STEPS: Partial<Record<AdminAuditAction, { method: AttemptMethod; kind: StepKind }>> = {
  LOGIN_CODE_SENT: { method: 'password', kind: 'step' },
  LOGIN_SUCCESS: { method: 'password', kind: 'success' },
  LOGIN_FAILURE: { method: 'password', kind: 'failure' },
  REGISTER_STARTED: { method: 'register', kind: 'step' },
  REGISTER_COMPLETED: { method: 'register', kind: 'success' },
  REGISTER_FAILED: { method: 'register', kind: 'failure' },
  GOOGLE_STARTED: { method: 'google', kind: 'step' },
  GOOGLE_LOGIN: { method: 'google', kind: 'success' },
  GOOGLE_LOGIN_FAILED: { method: 'google', kind: 'failure' },
  APPLE_LOGIN: { method: 'apple', kind: 'success' },
  APPLE_LOGIN_FAILED: { method: 'apple', kind: 'failure' },
};

/** Steps further apart than this belong to different attempts (the emailed code lives 10–15 min). */
export const ATTEMPT_GAP_MS = 15 * 60 * 1000;

/** Reasons on a non-failure step that are notes, not failure reasons. */
const SUCCESS_NOTES = new Set(['NEW_ACCOUNT', 'REVIEW_ACCOUNT']);

type Open = AuthAttempt & { closed: boolean; lastMs: number };

const timeOf = (event: AdminAuditEvent) => new Date(event.createdAt).getTime();

/**
 * How well an event fits an open attempt of the same method and app: 3 = same account,
 * 2 = same email domain, 1 = nothing contradicts it (e.g. Google opened, account not known yet), 0 = no.
 */
function fit(attempt: Open, event: AdminAuditEvent): number {
  const actorId = event.actor?.id ?? null;
  const attemptActorId = attempt.actor?.id ?? null;
  if (actorId && attemptActorId) return actorId === attemptActorId ? 3 : 0;
  const domain = event.emailDomain ?? null;
  if (domain && attempt.emailDomain) return domain === attempt.emailDomain ? 2 : 0;
  return 1;
}

/**
 * Folds the step-by-step sign-in log into one entry per attempt: who, how (password + code, Google,
 * Apple, sign-up), whether it worked and why not, from which app. Newest first.
 * Grouping is a best guess from what the log keeps (account, email domain, app, time); nothing new is stored.
 */
export function groupAuthAttempts(events: AdminAuditEvent[]): AuthLogEntry[] {
  const ordered = [...events].sort((a, b) => timeOf(a) - timeOf(b));
  const attempts: Open[] = [];
  const others: OtherLogEntry[] = [];

  for (const event of ordered) {
    const step = STEPS[event.action];
    if (!step) {
      others.push({ kind: 'other', id: event.id, endedAt: event.createdAt, event });
      continue;
    }
    const at = timeOf(event);
    const client = event.client ?? null;

    let best: Open | undefined;
    let bestFit = 0;
    for (let i = attempts.length - 1; i >= 0; i -= 1) {
      const candidate = attempts[i];
      if (!candidate || at - candidate.lastMs > ATTEMPT_GAP_MS) break;
      if (candidate.closed || candidate.method !== step.method || candidate.client !== client)
        continue;
      const score = fit(candidate, event);
      if (score > bestFit) {
        best = candidate;
        bestFit = score;
      }
    }

    // Kept sorted by last step, so the scan above can stop at the first stale attempt.
    if (best) attempts.splice(attempts.indexOf(best), 1);
    const attempt: Open = best ?? {
      kind: 'attempt',
      id: event.id,
      method: step.method,
      outcome: 'unfinished',
      reason: null,
      note: null,
      failures: 0,
      actor: null,
      emailDomain: null,
      client,
      audience: event.audience,
      startedAt: event.createdAt,
      endedAt: event.createdAt,
      events: [],
      closed: false,
      lastMs: at,
    };
    attempts.push(attempt);

    attempt.events.push(event);
    attempt.endedAt = event.createdAt;
    attempt.lastMs = at;
    if (event.actor) {
      attempt.actor = event.actor;
      attempt.audience = event.audience;
    } else if (!attempt.actor && event.audience && event.audience !== 'user') {
      attempt.audience = event.audience;
    }
    attempt.emailDomain ??= event.emailDomain ?? null;

    if (step.kind === 'failure') {
      attempt.failures += 1;
      attempt.outcome = 'failed';
      attempt.reason = event.reason ?? null;
    } else if (step.kind === 'success') {
      attempt.outcome = 'success';
      attempt.closed = true;
    }
    if (step.kind !== 'failure' && event.reason && SUCCESS_NOTES.has(event.reason)) {
      attempt.note = event.reason;
    }
  }

  const entries: AuthLogEntry[] = [
    ...attempts.map(({ closed: _closed, lastMs: _lastMs, ...attempt }): AuthAttempt => attempt),
    ...others,
  ];
  return entries.sort((a, b) => new Date(b.endedAt).getTime() - new Date(a.endedAt).getTime());
}
