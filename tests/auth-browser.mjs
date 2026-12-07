import assert from 'node:assert/strict';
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
    responses.push({ path, method, body: request.postDataJSON() });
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
  await button('Forgot password').click();
  await page.getByText('Check your inbox for the next step.').waitFor();
  assert.ok(responses.some((entry) => entry.path === '/auth/v1/recover'));

  await button('Sign in').click();
  await field('Password').fill('validpass12');
  await button('Sign in').click();
  await page.getByRole('heading', { name: 'Your starting point' }).waitFor();
  await page.reload();
  await page.getByRole('heading', { name: 'Your starting point' }).waitFor();
  assert.ok(responses.some((entry) => entry.path === '/auth/v1/token'));
  assert.ok(responses.filter((entry) => entry.path.includes('fitledger_read')).length >= 2);
  console.log('Browser auth passed with intercepted Supabase responses.');
} finally {
  await browser.close();
}
