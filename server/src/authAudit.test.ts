import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { describe, test } from 'node:test';
import express from 'express';
import { ZodError } from 'zod';
import {
  authFailureAction,
  authFailureReason,
  isRepeatRateLimit,
} from '@/middleware/authAudit.js';
import { describeClient, emailDomainOf, tagAuthFailure } from '@/services/audit.service.js';
import { AppError } from '@/utils/AppError.js';
import { realIpFromHeader, useRailwayClientIp } from '@/utils/clientIp.js';

const withAgent = (agent: string, headers: Record<string, string> = {}) => ({
  get: (name: string) =>
    name.toLowerCase() === 'user-agent' ? agent : headers[name.toLowerCase()],
});

describe('client IP behind Railway', () => {
  test('reads a plain X-Real-IP and ignores junk', () => {
    assert.equal(realIpFromHeader('203.0.113.7'), '203.0.113.7');
    assert.equal(realIpFromHeader(' 2001:db8::1 '), '2001:db8::1');
    assert.equal(realIpFromHeader('203.0.113.7, 10.0.0.1'), '203.0.113.7');
    assert.equal(realIpFromHeader(['198.51.100.2']), '198.51.100.2');
    assert.equal(realIpFromHeader('not-an-ip'), undefined);
    assert.equal(realIpFromHeader(''), undefined);
    assert.equal(realIpFromHeader(undefined), undefined);
  });

  test('req.ip prefers X-Real-IP and falls back to the proxy chain', async () => {
    const app = express();
    app.set('trust proxy', 1);
    useRailwayClientIp(app);
    app.get('/ip', (req, res) => {
      res.json({ ip: req.ip });
    });
    const server = app.listen(0);
    try {
      const { port } = server.address() as AddressInfo;
      const url = `http://127.0.0.1:${port}/ip`;
      const real = await fetch(url, {
        headers: { 'x-real-ip': '203.0.113.9', 'x-forwarded-for': '152.233.12.242' },
      }).then((r) => r.json() as Promise<{ ip: string }>);
      assert.equal(real.ip, '203.0.113.9');
      const fallback = await fetch(url, {
        headers: { 'x-forwarded-for': '198.51.100.4' },
      }).then((r) => r.json() as Promise<{ ip: string }>);
      assert.equal(fallback.ip, '198.51.100.4');
    } finally {
      server.close();
    }
  });
});

describe('sign-in log details', () => {
  test('names the app a request came from', () => {
    assert.equal(describeClient(withAgent('MindKeep/10 CFNetwork/3896.200.61 Darwin/27.2.0')), 'ios:10');
    assert.equal(describeClient(withAgent('okhttp/4.9.2')), 'android');
    assert.equal(describeClient(withAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/138')), 'web');
    assert.equal(describeClient(withAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7) Safari')), 'web-mobile');
    assert.equal(describeClient(withAgent('', { 'x-mindkeep-client': 'native' })), 'native');
  });

  test('keeps only the email domain', () => {
    assert.equal(emailDomainOf('Someone@Gmail.com'), 'gmail.com');
    assert.equal(emailDomainOf('no-at-sign'), null);
    assert.equal(emailDomainOf(undefined), null);
  });

  test('maps auth endpoints to log actions', () => {
    assert.equal(authFailureAction('POST', '/login'), 'LOGIN_FAILURE');
    assert.equal(authFailureAction('POST', '/login/code'), 'LOGIN_FAILURE');
    assert.equal(authFailureAction('POST', '/register'), 'REGISTER_FAILED');
    assert.equal(authFailureAction('POST', '/verify-email'), 'REGISTER_FAILED');
    assert.equal(authFailureAction('POST', '/google/finish'), 'GOOGLE_LOGIN_FAILED');
    assert.equal(authFailureAction('POST', '/apple'), 'APPLE_LOGIN_FAILED');
    assert.equal(authFailureAction('GET', '/login'), undefined);
    assert.equal(authFailureAction('POST', '/logout'), undefined);
  });

  test('prefers the tagged reason, then the error code', () => {
    const credentials = new AppError('Invalid email or password', {
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
    });
    assert.equal(authFailureReason(credentials), 'INVALID_CREDENTIALS');
    tagAuthFailure(credentials, { reason: 'NO_PASSWORD', userId: 'u1' });
    assert.equal(authFailureReason(credentials), 'NO_PASSWORD');
    // The tag never changes what the client receives.
    assert.equal(credentials.code, 'INVALID_CREDENTIALS');
    assert.equal(JSON.stringify(credentials).includes('NO_PASSWORD'), false);
    assert.equal(authFailureReason(new ZodError([])), 'VALIDATION_ERROR');
    assert.equal(authFailureReason(new Error('boom')), 'INTERNAL_ERROR');
  });

  test('logs only the first rate-limit refusal per window', () => {
    assert.equal(isRepeatRateLimit('RATE_LIMITED', { used: 11, limit: 10 }), false);
    assert.equal(isRepeatRateLimit('RATE_LIMITED', { used: 12, limit: 10 }), true);
    assert.equal(isRepeatRateLimit('WRONG_PASSWORD', { used: 50, limit: 10 }), false);
    assert.equal(isRepeatRateLimit('RATE_LIMITED', undefined), false);
  });
});
