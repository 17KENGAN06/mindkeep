import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { env } from '@/config/env.js';
import { requestGeminiJson } from '@/services/geminiJson.service.js';

const errors = {
  failedCode: 'TEST_FAILED',
  failedMessage: 'failed',
  unavailableCode: 'TEST_UNAVAILABLE',
  unavailableMessage: 'unavailable',
  logLabel: 'Test',
};
const realFetch = globalThis.fetch;
const realKey = env.GEMINI_API_KEY;
const realModel = env.GEMINI_MODEL;

const answer = (text: string) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }));
const refusal = (status: number) =>
  new Response(JSON.stringify({ error: { status: 'X', message: 'x' } }), { status });

/** Replies in order (the last one repeats); returns the models that were asked. */
function mockGemini(...replies: Array<() => Response>): string[] {
  const asked: string[] = [];
  env.GEMINI_API_KEY = 'test-key';
  env.GEMINI_MODEL = undefined;
  globalThis.fetch = (async (url: string | URL | Request) => {
    asked.push(/models\/(.+):/.exec(String(url))?.[1] ?? '');
    return replies[Math.min(asked.length, replies.length) - 1]!();
  }) as typeof fetch;
  return asked;
}

afterEach(() => {
  globalThis.fetch = realFetch;
  env.GEMINI_API_KEY = realKey;
  env.GEMINI_MODEL = realModel;
});

describe('requestGeminiJson', () => {
  it('returns the first readable answer', async () => {
    const asked = mockGemini(() => answer('{"a":1}'));
    assert.deepEqual(await requestGeminiJson('x', errors), { a: 1 });
    assert.equal(asked.length, 1);
  });

  const nextModelCases: Array<[string, () => Response]> = [
    ['broken JSON', () => answer('{"a":')],
    ['an empty answer', () => answer('')],
    ['a busy model', () => refusal(503)],
    ['a used-up quota', () => refusal(429)],
    [
      'a timeout',
      () => {
        throw new DOMException('late', 'TimeoutError');
      },
    ],
    [
      'a network error',
      () => {
        throw new TypeError('fetch failed');
      },
    ],
  ];
  for (const [name, reply] of nextModelCases) {
    it(`moves on to another model after ${name}`, async () => {
      const asked = mockGemini(reply, () => answer('{"a":2}'));
      assert.deepEqual(await requestGeminiJson('x', errors), { a: 2 });
      assert.equal(asked.length, 2);
      assert.notEqual(asked[0], asked[1]);
    });
  }

  it('repeats a refused request without the thinking setting', async () => {
    const asked = mockGemini(
      () => refusal(400),
      () => answer('{"a":3}'),
    );
    assert.deepEqual(await requestGeminiJson('x', errors), { a: 3 });
    assert.equal(asked[0], asked[1]);
  });

  it('reports the right error when every model fails', async () => {
    mockGemini(() => refusal(503));
    await assert.rejects(requestGeminiJson('x', errors), { code: 'TEST_FAILED', statusCode: 502 });
    mockGemini(() => refusal(429));
    await assert.rejects(requestGeminiJson('x', errors), { code: 'RATE_LIMITED' });
    mockGemini(() => refusal(403));
    await assert.rejects(requestGeminiJson('x', errors), { code: 'TEST_UNAVAILABLE' });
  });
});
