import { Buffer } from 'node:buffer';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const origin = process.env.FITLEDGER_CAMERA_URL || 'http://localhost:8086';
const localAssets = process.env.FITLEDGER_CAMERA_LOCAL_ASSETS === '1';
const browser = await chromium.launch({
  executablePath: process.env.FITLEDGER_BROWSER,
  channel: process.env.FITLEDGER_BROWSER ? undefined : 'msedge',
  args: ['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'],
});
const page = await browser.newPage({viewport:{width:390,height:844}, permissions:['camera']});
const errors = [];
const uploads = [];
const remoteRequests = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('request',(request) => {
  if (['POST','PUT','PATCH'].includes(request.method())) uploads.push(request.url());
  if (localAssets && /^https?:/.test(request.url()) && new URL(request.url()).origin !== new URL(origin).origin) remoteRequests.push(request.url());
});
try {
  if (localAssets) await page.route('**/*',(route) => {
    const url = new URL(route.request().url());
    return /^https?:$/.test(url.protocol) && url.origin !== new URL(origin).origin ? route.abort() : route.continue();
  });
  await page.addInitScript((localAssets) => {
    let expected = 0;
    let received = 0;
    let header = '';
    window.FitLedgerCamera = {token:'test-token',owner:'camera-evidence-test',theme:'dark',localAssets};
    window.ReactNativeWebView = {postMessage(raw) {
      const data = JSON.parse(raw);
      if (!data.type.startsWith('export-')) return;
      if (data.type === 'export-start') {expected = data.bytes; received = 0; header = '';}
      if (data.type === 'export-chunk') {
        if (!header) header = data.encoded;
        received += atob(data.encoded).length;
      }
      if (data.type === 'export-finish') window.exported = {expected,received,header};
      window.dispatchEvent(new CustomEvent('fitledger-camera-ack',{detail:{index:data.index}}));
    }};
  },localAssets);
  const button = (name) => page.getByRole('button',{name,exact:true});
  assert.equal((await page.goto(origin+(localAssets ? '/form-camera-local' : '/form-camera'),{timeout:65000})).status(),200);
  await button('Start form camera').click();
  await button('Stop camera').waitFor({timeout:65000});
  assert.equal(await page.locator('video').evaluate((element) => element.srcObject.getAudioTracks().length),0);
  await page.getByText('Estimated reps',{exact:true}).waitFor();
  await button('Record set').click();
  await page.getByText(/Recording 0:01/).waitFor();
  await button('Stop recording').click();
  await page.getByRole('heading',{name:'Review recording',exact:true}).waitFor();
  await page.getByText(/0 estimated reps.*Rep counter in video/).waitFor();
  await button('Save recording').click();
  await page.getByText('Recording saved on this device.',{exact:true}).waitFor();
  await button('Stop camera').click();
  await page.reload();
  await button('Play video').click();
  const recording = page.getByLabel('Recorded Squat exercise',{exact:true});
  await recording.waitFor();
  await page.waitForFunction(() => document.querySelector('video[aria-label="Recorded Squat exercise"]')?.readyState >= 2);
  await button('Share video').click();
  await page.waitForFunction(() => window.exported?.received > 1000);
  const file = await page.evaluate(() => window.exported);
  assert.equal(file.expected,file.received);
  assert.equal(Buffer.from(file.header,'base64').subarray(0,4).toString('hex'),'1a45dfa3');
  await button('Delete video').click();
  await button('Delete saved recording').click();
  await page.getByText('Saved videos and their rep counts will appear here.').waitFor();
  assert.deepEqual(uploads,[]);
  assert.deepEqual(remoteRequests,[]);
  assert.deepEqual(errors,[]);
  console.log('Camera passed live preview, MediaPipe on a synthetic feed, silent recording with counter overlay, local reload, playback, export bridge and deletion.');
} finally {await browser.close();}
