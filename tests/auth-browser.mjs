import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: process.env.FITLEDGER_BROWSER,
  channel: process.env.FITLEDGER_BROWSER ? undefined : 'msedge',
});
try {
  const page = await browser.newPage();
  const responses = [];
  const user = {
    id: '22222222-2222-4222-8222-222222222222', aud: 'authenticated', role: 'authenticated',
    email: 'athlete@example.test', app_metadata: {}, user_metadata: {}, created_at: '2026-12-07T00:00:00Z',
  };
  const session = { user, access_token: 'browser-test-token', refresh_token: 'browser-test-refresh', token_type: 'bearer', expires_in: 3600 };
  await page.route('http://127.0.0.1:54321/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, GET, PUT, OPTIONS' };
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const requestUrl = new URL(request.url());
    responses.push({ path, method, body: request.postDataJSON(), query: requestUrl.searchParams, authorization: request.headers().authorization });
    if (path === '/auth/v1/authorize') {
      const callback = new URL(requestUrl.searchParams.get('redirect_to'));
      callback.searchParams.set('code', 'test-pkce-code');
      return route.fulfill({ status: 302, headers: { ...headers, location: callback.href } });
    }
    const payload = path === '/auth/v1/signup' || path === '/auth/v1/user' ? user
      : path === '/auth/v1/token' ? session
      : path.includes('fitledger_read') ? { revision: 0, document: {} }
      : path.includes('fitledger_write') ? 1 : {};
    await route.fulfill({ status: 200, headers, json: payload });
  });
  const base = process.env.FITLEDGER_AUTH_TEST_URL || 'http://localhost:8082';
  const button = (name) => page.getByRole('button', { name, exact: true }).last();
  const field = (name) => page.getByLabel(name, { exact: true });
  await page.goto(base, { timeout: 90000 });
  await field('Email').waitFor({ timeout: 90000 });
  assert.equal(await page.getByRole('tab', { name: 'Home' }).count(), 0);

  await page.getByRole('button', { name: 'Register', exact: true }).first().click();
  await field('Email').fill('athlete@example.test');
  await field('Password').fill('validpass12');
  await button('Register').click();
  await page.getByText('Check your inbox for the next step.').waitFor();
  assert.ok(responses.some((entry) => entry.path === '/auth/v1/signup' && entry.body.email === user.email));

  await button('Forgot password').click();
  await button('Send reset link').click();
  await page.getByText('Check your inbox for the next step.').waitFor();
  assert.ok(responses.some((entry) => entry.path === '/auth/v1/recover'));

  await button('Back to sign in').click();
  await field('Password').fill('validpass12');
  await button('Sign in').click();
  await page.getByRole('heading', { name: 'Your starting point' }).waitFor();
  await page.reload();
  await page.getByRole('heading', { name: 'Your starting point' }).waitFor();
  assert.ok(responses.some((entry) => entry.path === '/auth/v1/token'));
  assert.ok(responses.filter((entry) => entry.path.includes('fitledger_read')).length >= 2);
  assert.ok(responses.filter((entry) => entry.path.includes('fitledger_read')).every((entry) => entry.authorization === 'Bearer ' + session.access_token));
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await button('Continue with Google').click();
  await page.getByRole('heading', { name: 'Your starting point' }).waitFor();
  const authorize = responses.find((entry) => entry.path === '/auth/v1/authorize');
  const token = responses.find((entry) => entry.query.get('grant_type') === 'pkce');
  assert.equal(authorize.query.get('provider'), 'google');
  assert.equal(authorize.query.get('code_challenge_method').toLowerCase(), 's256');
  assert.equal(authorize.query.get('code_challenge'), createHash('sha256').update(token.body.code_verifier).digest('base64url'));
  assert.equal(token.body.auth_code, 'test-pkce-code');
  assert.equal(new URL(page.url()).pathname, '/');
  console.log('Browser auth passed for email, session bearer tokens, and the Google PKCE exchange with intercepted responses.');
} finally {
  await browser.close();
}
