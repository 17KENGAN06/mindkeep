import type { AdminAuditAction } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { prisma } from '@/config/prisma.js';
import {
  authFailureTag,
  describeClient,
  emailDomainOf,
  recordAdminAudit,
} from '@/services/audit.service.js';
import { AppError } from '@/utils/AppError.js';

/** Sign-in and sign-up endpoints (paths inside the /api/auth router) whose failures are logged. */
const FAILURE_ACTIONS: Record<string, AdminAuditAction> = {
  '/login': 'LOGIN_FAILURE',
  '/login/code': 'LOGIN_FAILURE',
  '/register': 'REGISTER_FAILED',
  '/verify-email': 'REGISTER_FAILED',
  '/google': 'GOOGLE_LOGIN_FAILED',
  '/google/mobile-start': 'GOOGLE_LOGIN_FAILED',
  '/google/finish': 'GOOGLE_LOGIN_FAILED',
  '/apple': 'APPLE_LOGIN_FAILED',
};

export function authFailureAction(method: string, path: string): AdminAuditAction | undefined {
  if (method !== 'POST') return undefined;
  return FAILURE_ACTIONS[path.replace(/\/+$/, '') || '/'];
}

export function authFailureReason(error: unknown): string {
  const tagged = authFailureTag(error);
  if (tagged) return tagged.reason;
  if (error instanceof ZodError) return 'VALIDATION_ERROR';
  if (error instanceof AppError) return error.code;
  return 'INTERNAL_ERROR';
}

type RateLimitInfo = { used: number; limit: number };

/** A blocked client keeps retrying; log only the first refusal of each rate-limit window. */
export function isRepeatRateLimit(reason: string, info: RateLimitInfo | undefined): boolean {
  return reason === 'RATE_LIMITED' && info !== undefined && info.used > info.limit + 1;
}

/**
 * Error hook for the auth router: writes failed sign-ins and sign-ups to the admin sign-in log
 * (why it failed, which app, the email's domain), then passes the error on unchanged.
 */
export async function auditAuthFailure(
  err: unknown,
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const action = authFailureAction(req.method, req.path);
    const reason = authFailureReason(err);
    const rateLimit = (req as Request & { rateLimit?: RateLimitInfo }).rateLimit;
    if (action && !isRepeatRateLimit(reason, rateLimit)) {
      const body = (req.body ?? {}) as { email?: unknown };
      let userId = authFailureTag(err)?.userId ?? null;
      if (!userId && req.path === '/login/code' && typeof body.email === 'string') {
        const user = await prisma.user.findUnique({
          where: { email: body.email.trim().toLowerCase() },
          select: { id: true },
        });
        userId = user?.id ?? null;
      }
      await recordAdminAudit({
        action,
        actorUserId: userId,
        reason: req.path === '/login/code' && reason === 'INVALID_LOGIN_CODE' ? 'WRONG_CODE' : reason,
        client: describeClient(req),
        emailDomain: emailDomainOf(body.email),
      });
    }
  } catch {
    // The log must never change what the client gets back.
  }
  next(err);
}
