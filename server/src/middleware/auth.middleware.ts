import type { NextFunction, Request, Response } from 'express';
import { UserRole } from '@prisma/client';
import { ACCESS_TOKEN_COOKIE, getAuthCookieClearOptions } from '@/config/cookies.js';
import { env } from '@/config/env.js';
import { prisma } from '@/config/prisma.js';
import { asyncHandler } from '@/middleware/asyncHandler.js';
import { AppError } from '@/utils/AppError.js';
import { markVisit } from '@/services/lastVisit.js';
import { findActiveAuthSession } from '@/services/session.service.js';
import { getAccessTokenFromRequest } from '@/utils/accessToken.js';
import { verifyAccessToken } from '@/utils/jwt.js';

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  timezone: true,
  role: true,
  createdAt: true,
  updatedAt: true,
} as const;

function isAdminEmail(email: string): boolean {
  return env.ADMIN_EMAILS.includes(email.toLowerCase());
}

export const requireAuth = asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
  const token = getAccessTokenFromRequest(req);

  if (!token) {
    throw new AppError('Authentication required', {
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
  }

  const payload = verifyAccessToken(token);
  const session = await findActiveAuthSession(payload.jti, payload.sub);

  if (!session) {
    res.clearCookie(ACCESS_TOKEN_COOKIE, getAuthCookieClearOptions());
    throw new AppError('Authentication required', {
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
  }

  const found = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { ...publicUserSelect, lastSeenAt: true },
  });

  if (!found) {
    throw new AppError('User not found', {
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
  }

  const { lastSeenAt, ...account } = found;
  let user = account;

  // Promote / keep admin from ADMIN_EMAILS without manual SQL.
  if (isAdminEmail(user.email) && user.role !== UserRole.ADMIN) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { role: UserRole.ADMIN },
      select: publicUserSelect,
    });
  }

  // During maintenance, drop non-admin sessions so the UI stays on the notice screen.
  if (
    env.MAINTENANCE_MODE &&
    user.role !== UserRole.ADMIN &&
    !isAdminEmail(user.email)
  ) {
    res.clearCookie(ACCESS_TOKEN_COOKIE, getAuthCookieClearOptions());
    throw new AppError('Authentication required', {
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
  }

  markVisit({ id: user.id, updatedAt: user.updatedAt, lastSeenAt });
  req.user = user;
  req.authSessionId = session.id;
  next();
});

export const requireAdmin = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  if (!req.user) {
    throw new AppError('Authentication required', {
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
  }

  const allowed = req.user.role === UserRole.ADMIN || isAdminEmail(req.user.email);

  if (!allowed) {
    throw new AppError('Admin access required', {
      statusCode: 403,
      code: 'FORBIDDEN',
    });
  }

  next();
});
