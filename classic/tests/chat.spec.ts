import { expect, test } from '@playwright/test';
import { POST } from '../app/api/chat/route';
import { createChatLimiter } from '../lib/chat-rate-limit';
import { questions } from '../lib/chat';

test('rolling quotas expire and bound requests across addresses', () => {
  const limit = createChatLimiter();
  for (let client = 0; client < 6; client++) {
    for (let i = 0; i < 10; i++) expect(limit(String(client), 0)).toBe(0);
    expect(limit(String(client), 0)).toBe(60);
  }
  expect(limit('another', 59_001)).toBe(1);
  expect(limit('another', 60_000)).toBe(0);
});

test('chat preserves context, includes post summaries and throttles before NVIDIA', async () => {
  const originalFetch = globalThis.fetch;
  const env = process.env;
  const answer = 'Long previous answer. '.repeat(60).trim();
  const ask = (content: string) => POST(new Request('http://localhost/api/chat', {
    method: 'POST',
    body: JSON.stringify({ messages: [
      { role: 'user', content: 'a'.repeat(600) },
      { role: 'assistant', content: answer },
      { role: 'user', content },
    ] }),
  }));
  let calls = 0;
  try {
    process.env = { ...env, NVIDIA_API_KEY: 'test', NVIDIA_MODEL: 'test' };
    globalThis.fetch = async (_, init) => {
      calls++;
      const { messages } = JSON.parse(String(init?.body));
      expect(messages[0].content).toContain('merged contribution to Matplotlib');
      expect(messages[0].content).toContain('AI Intern at Smartshopz LLP');
      expect(messages[0].content).toContain('backend reliability for e-commerce applications');
      expect(messages[0].content).not.toContain('StoryPop');
      expect(messages[1].content).toHaveLength(500);
      expect(messages[2].content).toBe(answer);
      expect(messages[3].content).toMatch(/^More\?\n\n\(Reply in a warm, natural tone/);
      return Response.json({ choices: [{ message: { content: 'ok' } }] });
    };
    for (let i = 0; i < 10; i++) expect((await ask('More?')).status).toBe(200);
    const response = await ask('More?');
    expect(response.status).toBe(429);
    expect(Number(response.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect((await ask(questions.projects)).status).toBe(200);
    expect(calls).toBe(10);
  } finally {
    globalThis.fetch = originalFetch;
    process.env = env;
  }
});

test('replies cut off by the token limit end cleanly', async () => {
  const originalFetch = globalThis.fetch;
  const env = process.env;
  const replies = [
    ['First paragraph.\n\nSecond paragraph.\n\nThe project is hosted', 'length', /^First paragraph\.\n\nSecond paragraph\.\n\nThat’s all/],
    ['One sentence. Then the project is hosted', 'length', /^One sentence\.\n\nThat’s all/],
    ['Intro.\n\nUseful fact. Partial text', 'length', /^Intro\.\n\nUseful fact\.\n\nThat’s all/],
    ['First sentence. Final sentence.', 'length', /^First sentence\. Final sentence\.\n\nThat’s all/],
    ['**Finished!**\n1. Partial item', 'length', /^\*\*Finished!\*\*\n\nThat’s all/],
    ['1. First unfinished item', 'length', /^1\. First unfinished item…\n\nThat’s all/],
    ['One sentence. No final stop', 'stop', /^One sentence\. No final stop$/],
  ] as const;
  try {
    process.env = { ...env, VERCEL: '1', NVIDIA_API_KEY: 'test', NVIDIA_MODEL: 'test' };
    for (const [content, finish_reason, expected] of replies) {
      globalThis.fetch = async () => Response.json({ choices: [{ message: { content }, finish_reason }] });
      const response = await POST(new Request('http://localhost/api/chat', {
        method: 'POST',
        headers: { 'x-vercel-forwarded-for': 'cutoff-test' },
        body: JSON.stringify({ messages: [{ role: 'user', content: 'Tell me more' }] }),
      }));
      expect((await response.json()).message).toMatch(expected);
    }
  } finally {
    globalThis.fetch = originalFetch;
    process.env = env;
  }
});

test('a stalled model request is retried once', async () => {
  const originalFetch = globalThis.fetch;
  const env = process.env;
  let failures = 1;
  let calls = 0;
  const ask = () => POST(new Request('http://localhost/api/chat', {
    method: 'POST',
    headers: { 'x-vercel-forwarded-for': 'retry-test' },
    body: JSON.stringify({ messages: [{ role: 'user', content: 'Tell me more' }] }),
  }));
  try {
    process.env = { ...env, VERCEL: '1', NVIDIA_API_KEY: 'test', NVIDIA_MODEL: 'test' };
    globalThis.fetch = async () => {
      calls++;
      if (failures-- > 0) throw new DOMException('Timed out', 'TimeoutError');
      return Response.json({ choices: [{ message: { content: 'ok' } }] });
    };
    expect((await ask()).status).toBe(200);
    expect(calls).toBe(2);
    failures = 5;
    calls = 0;
    expect((await ask()).status).toBe(500);
    expect(calls).toBe(2);
  } finally {
    globalThis.fetch = originalFetch;
    process.env = env;
  }
});
