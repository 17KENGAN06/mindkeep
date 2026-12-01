import { isIP } from 'node:net';
import type { Express } from 'express';

/**
 * The visitor's IP as Railway's public edge reports it.
 *
 * Behind Railway, `req.ip` from `X-Forwarded-For` with `trust proxy` gave the address of a
 * Railway proxy (many unrelated users shared one `152.233.x.x` address), so per-IP rate limits
 * were shared between strangers. Railway overwrites `X-Real-IP` on its public edge, and the hop
 * count in front of the app is not fixed, so that header is the reliable source there.
 * Returns undefined when the header is missing or not a plain IP address.
 */
export function realIpFromHeader(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  const candidate = raw?.split(',')[0]?.trim();
  if (!candidate || candidate.length > 45) return undefined;
  return isIP(candidate) ? candidate : undefined;
}

/**
 * Makes `req.ip` (used by every rate limiter and by morgan) prefer Railway's `X-Real-IP`.
 * Only for production behind Railway: anywhere else a client could set the header itself.
 */
export function useRailwayClientIp(app: Express): void {
  const proto = app.request as object;
  const original = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(proto), 'ip')
    ?? Object.getOwnPropertyDescriptor(proto, 'ip');
  Object.defineProperty(proto, 'ip', {
    configurable: true,
    enumerable: true,
    get(this: { headers: Record<string, string | string[] | undefined> }) {
      return realIpFromHeader(this.headers['x-real-ip']) ?? original?.get?.call(this);
    },
  });
}
