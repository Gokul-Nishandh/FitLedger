import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { relative, resolve, sep } from 'node:path';

const directory = resolve(process.argv[2] ?? 'dist');
const html = await readFile(resolve(directory,'index.html'),'utf8');
const scripts = await readdir(resolve(directory,'_expo/static/js/web'));
const js = scripts.filter((file) => /\.js$/.test(file)).map((file) => '/_expo/static/js/web/' + file);
const assetRoot = resolve(directory,'assets');
const fonts = (await readdir(assetRoot,{recursive:true,withFileTypes:true}))
  .filter((file) => file.isFile() && /\.(?:ttf|woff2?)$/.test(file.name))
  .map((file) => '/' + relative(directory,resolve(file.parentPath,file.name)).split(sep).join('/'));
const prefetch = [...js,...fonts].sort();
const version = createHash('sha256').update(html).update(prefetch.join('\n')).digest('hex').slice(0,12);
const worker = `
const key = 'fitledger-app-${version}';
const index = '/index.html';
const assets = new Set(${JSON.stringify(prefetch)});
self.addEventListener('install', event => {
  event.waitUntil(caches.open(key).then(cache => cache.addAll([index, ...assets])));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(name => name.startsWith('fitledger-app-') && name !== key)
    .map(name => caches.delete(name)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' && ['/', '/index.html', '/form-camera', '/form-camera/'].includes(url.pathname)) {
    event.respondWith(fetch(request).catch(() => caches.open(key).then(cache => cache.match(index))));
  } else if (assets.has(url.pathname)) {
    event.respondWith(caches.open(key).then(cache => cache.match(url.pathname)).then(response => response || fetch(request)));
  }
});
`;
await writeFile(resolve(directory,'fitledger-offline.js'),worker);
const boot = '<script>if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("/fitledger-offline.js",{updateViaCache:"none"}).catch(()=>{}))}</script>';
await writeFile(resolve(directory,'index.html'),html.replace('</body>',boot+'</body>'));
