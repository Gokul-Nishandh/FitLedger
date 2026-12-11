import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const base = process.env.FITLEDGER_PHASE3_URL || 'http://localhost:8087';
const backend = process.env.FITLEDGER_PHASE3_BACKEND || 'http://127.0.0.1:54321';
const browser = await chromium.launch({channel:'msedge'});
try {
  const page = await browser.newPage({viewport:{width:375,height:812},acceptDownloads:true});
  const faults = [];
  page.on('pageerror',(error) => faults.push(error.message));
  const email = 'test@example.test';
  const id = '266e0df9-bda9-4f03-8d22-f9a9ae50f777';
  const user = {id,aud:'authenticated',role:'authenticated',email,app_metadata:{},user_metadata:{},created_at:new Date().toISOString()};
  let document = {profile:{name:'Test Athlete',age:30,height:173,weight:75,targetWeight:72,goal:'Maintenance',experience:'Beginner',
    activity:1.2,diet:'',frequency:3,split:'Full Body',steps:8000,water:2000,units:'Metric',equation:'Skip',calories:2100,protein:110,carbs:240,fat:70}};
  let revision=0, offline=false, updates=0, accountDeleted=false;
  const receipts = new Set();
  await page.route(backend+'/**',async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const headers = {'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST, GET, OPTIONS'};
    if (request.method() === 'OPTIONS') return route.fulfill({status:204,headers});
    if (offline && path.includes('/rest/v1/')) return route.abort('internetdisconnected');
    let json = {};
    if (path.endsWith('/token')) json={access_token:'fixture-token',refresh_token:'test-refresh',token_type:'bearer',expires_in:3600,user};
    if (path.endsWith('/user')) json=user;
    if (path.endsWith('fitledger_read_v3')) json={document,revision};
    if (path.endsWith('fitledger_write_v3')) {
      const body = request.postDataJSON();
      if (receipts.has(body.request_id)) return route.fulfill({status:200,headers,json:revision});
      assert.match(body.request_id,/^[0-9a-f-]{36}$/i);
      assert.equal(body.expected,revision);
      receipts.add(body.request_id);
      document=body.document; json=++revision; updates++;
    }
    if (path.endsWith('/fitness-coach')) {
      const body = request.postDataJSON();
      if (body.action === 'status') json={enabled:true};
      else {
        assert.equal(body.consent,true);assert.equal(document.coaching.aiConsent,true);
        json={answer:'Fixture summary calculated for your test account.'};
      }
    }
    if (path.endsWith('/nutrition-tools')) json={enabled:false};
    if (path.endsWith('/delete-account')) {
      assert.equal(request.postDataJSON().confirm,'DELETE');
      accountDeleted=true; json={deleted:true};
    }
    return route.fulfill({status:200,headers,json});
  });
  const button = (name) => page.getByRole('button',{name,exact:true}).last();
  const tab = (name) => page.getByRole('tab',{name,exact:true});
  const field = (name) => page.getByLabel(name,{exact:true});
  const wait = async (predicate,message) => {
    for (let attempt=0;attempt<60;attempt++) {
      if (predicate()) return;
      await page.waitForTimeout(100);
    }
    throw new Error(message);
  };
  assert.equal((await page.goto(base)).status(),200);
  await field('Email').fill(email); await page.locator('input[type=password]').fill('FixturePassword12'); await button('Sign in').click();
  await button('+500 steps').waitFor({timeout:55000});
  offline=true;
  await button('+500 steps').click();
  await page.getByText(/Can’t reach cloud sync/).waitFor();
  await page.reload();
  await page.getByText('500 / 8,000',{exact:true}).waitFor();
  offline=false;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await wait(() => Object.values(document.steps ?? {}).includes(500),'Offline +500 did not reach the outbox.');
  await tab('Nutrition').click();
  await button('Breakfast').focus();
  await page.keyboard.press('Enter');
  assert.equal(await button('Breakfast').getAttribute('aria-expanded'),'true');
  await button('Add to Breakfast').waitFor();
  await button('Dinner').click();
  assert.equal(await button('Breakfast').getAttribute('aria-expanded'),'false');
  await button('Add to Dinner').waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await mkdir('.expo/fitledger-checks',{recursive:true});
  await page.screenshot({path:'.expo/fitledger-checks/phase3-meal-dropdown.png'});
  await tab('Workout').click();
  await button('Quick workout log').click();
  await field('Workout description').fill('Bench press, 60 kilograms, 12 reps');
  await button('Review workout entry').click();
  await button('Confirm workout entry').click();
  await button('Finish workout').click();
  await tab('Progress').click();
  await button('Progress view').click();
  await button('Recovery').click();
  await button('Log recovery').click();
  await field('Sleep (hours)').fill('7.5');
  await button('Save recovery').click();
  await page.getByText(/Mean self-reported sleep: 7.5 h/).waitFor();
  await button('Settings').click();
  await button('Privacy and AI').click();
  await page.getByRole('switch',{name:'Allow AI coaching'}).click();
  await wait(() => document.coaching?.aiConsent === true,'Coaching consent did not sync.');
  const [download] = await Promise.all([page.waitForEvent('download'),button('Download data export').click()]);
  assert.match(download.suggestedFilename(),/^fitledger-data-.*\.json$/);
  await button('Coach').click();
  await field('Ask about your training').fill('Summarize the last seven days.');
  await button('Send to coach').click();
  await page.getByText('Fixture summary calculated for your test account.').waitFor();
  if (process.env.FITLEDGER_PHASE3_OFFLINE === '1') {
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await page.context().setOffline(true);
    offline=true;
    await page.reload();
    await page.getByText('500 / 8,000',{exact:true}).waitFor();
    await page.context().setOffline(false);
    offline=false;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    console.log('Production app shell and signed-in cache reopened in airplane mode.');
  }
  if (!process.env.FITLEDGER_PHASE3_URL) {
    await button('Settings').click();
    await button('Delete account').click();
    await field('Account deletion confirmation').fill('DELETE');
    await button('Delete account').click();
    await field('Email').waitFor();
    assert.equal(accountDeleted,true);
    assert.equal(await page.evaluate(() => Object.keys(window.localStorage).some((key) => key.includes('ledger-266e'))),false);
  }
  assert.ok(updates >= 4);
  assert.deepEqual(faults,[]);
  console.log('Phase 3 browser passed offline reconnect, keyboard meal dropdowns, workout logging, recovery, coach consent and export.');
} finally {await browser.close();}
