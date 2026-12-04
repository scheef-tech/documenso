import { Hono } from 'hono';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AUTH_SESSION_LIFETIME } from '../../config';
import { setSessionCookie } from './session-cookies';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_WEBAPP_URL = 'http://localhost:3000';
  process.env.NEXTAUTH_SECRET = 'test-secret';
});

// Keep Prisma out of the test; only the cookie helpers are under test.
vi.mock('./session', () => ({ generateSessionToken: () => 'token' }));

const app = new Hono().get('/', async (c) => {
  await setSessionCookie(c, 'token');

  return c.text('ok');
});

const getSessionCookieExpiry = async () => {
  const res = await app.request('/');
  const expires = /Expires=([^;]+)/.exec(res.headers.get('set-cookie') ?? '')?.[1];

  return new Date(expires ?? '').getTime();
};

describe('setSessionCookie', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('computes the cookie expiry per call, not once at module load', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });

    const first = new Date('2026-01-01T00:00:00Z');
    vi.setSystemTime(first);
    expect(await getSessionCookieExpiry()).toBe(first.getTime() + AUTH_SESSION_LIFETIME);

    const later = new Date('2026-03-01T00:00:00Z');
    vi.setSystemTime(later);
    expect(await getSessionCookieExpiry()).toBe(later.getTime() + AUTH_SESSION_LIFETIME);
  });
});
