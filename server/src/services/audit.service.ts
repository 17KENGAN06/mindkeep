import type { AdminAuditAction } from '@prisma/client';
import { logger } from '@/config/logger.js';
import { prisma } from '@/config/prisma.js';

type RecordAuditInput = {
  action: AdminAuditAction;
  actorUserId?: string | null;
  targetType?: string | null;
  targetId?: string | null;
  reason?: string | null;
  client?: string | null;
  emailDomain?: string | null;
};

type RequestLike = {
  get(name: string): string | undefined;
};

/**
 * Short label for where a request came from: "ios:<build>", "android", "native", "web".
 * The iOS app's user agent is "MindKeep/<build> CFNetwork/… Darwin/…"; Android sends okhttp.
 */
export function describeClient(req: RequestLike): string {
  const agent = req.get('user-agent') ?? '';
  const iosBuild = /^MindKeep\/(\d{1,6})\b/.exec(agent)?.[1];
  if (iosBuild) return `ios:${iosBuild}`;
  if (/okhttp\//i.test(agent)) return 'android';
  if (req.get('x-mindkeep-client') === 'native') return 'native';
  if (/iPhone|iPad|Android|Mobile/i.test(agent)) return 'web-mobile';
  return 'web';
}

/** "gmail.com" from "someone@gmail.com"; never stores the whole address. */
export function emailDomainOf(email: unknown): string | null {
  if (typeof email !== 'string') return null;
  const at = email.lastIndexOf('@');
  if (at < 0) return null;
  const domain = email.slice(at + 1).trim().toLowerCase();
  return domain && domain.length <= 100 ? domain : null;
}

type AuthFailureTag = { reason: string; userId?: string | null };
const authFailureTags = new WeakMap<object, AuthFailureTag>();

/**
 * Notes why a sign-in failed without changing the response (the client still sees the same
 * INVALID_CREDENTIALS, so nobody can probe which emails have accounts).
 */
export function tagAuthFailure<T extends object>(error: T, tag: AuthFailureTag): T {
  authFailureTags.set(error, tag);
  return error;
}

export function authFailureTag(error: unknown): AuthFailureTag | undefined {
  return typeof error === 'object' && error !== null ? authFailureTags.get(error) : undefined;
}

/** How long audit events are kept; older ones are removed by the hourly job. */
export const ADMIN_AUDIT_RETENTION_DAYS = 30;

/**
 * Deletes audit events older than the retention window. Never throws: a failed cleanup
 * must not stop the reminder job it runs with. Returns how many rows were removed.
 */
export async function pruneAdminAudit(now: Date = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - ADMIN_AUDIT_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  try {
    const { count } = await prisma.adminAuditEvent.deleteMany({ where: { createdAt: { lt: cutoff } } });
    if (count > 0) logger.info('Pruned old admin audit events', { count, cutoff: cutoff.toISOString() });
    return count;
  } catch {
    logger.error('Failed to prune admin audit events');
    return 0;
  }
}

export async function recordAdminAudit(input: RecordAuditInput): Promise<void> {
  try {
    await prisma.adminAuditEvent.create({
      data: {
        action: input.action,
        actorUserId: input.actorUserId ?? null,
        targetType: input.targetType ?? null,
        targetId: input.targetId ?? null,
        reason: input.reason?.slice(0, 64) ?? null,
        client: input.client?.slice(0, 32) ?? null,
        emailDomain: input.emailDomain ?? null,
      },
    });
  } catch {
    logger.error('Failed to write admin audit event', { action: input.action });
  }
}
