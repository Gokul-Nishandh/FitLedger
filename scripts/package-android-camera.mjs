import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const target = resolve(process.argv[2], 'fitledger-camera');
const web = resolve('.expo/form-camera-export');
const modelFile = 'pose_landmarker_lite.task';
const modelHash = '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a';
const modelUrl = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/' + modelFile;
const modelCache = resolve('.expo', modelFile);

let model = await readFile(modelCache).catch(() => null);
if (!model) {
  const response = await fetch(modelUrl, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error('Could not download the bundled MediaPipe pose model.');
  model = Buffer.from(await response.arrayBuffer());
}
if (createHash('sha256').update(model).digest('hex') !== modelHash) throw new Error('Unexpected MediaPipe pose model checksum.');
await mkdir(dirname(modelCache), { recursive: true });
await writeFile(modelCache, model);

const env = { ...process.env, CI: '1', EXPO_NO_DOTENV: '1' };
for (const name of Object.keys(env)) if (name.startsWith('EXPO_PUBLIC_')) delete env[name];
const cli = spawnSync(process.execPath, [require.resolve('expo/bin/cli'), 'export', '--platform', 'web', '--output-dir', web], {
  env, stdio: 'inherit',
});
if (cli.status !== 0) throw cli.error ?? new Error('Could not export the embedded camera.');

await mkdir(target, { recursive: true });
await copyFile(join(web, 'index.html'), join(target, 'index.html'));
for (const root of ['_expo', 'assets']) {
  for (const item of await readdir(join(web, root), { recursive: true, withFileTypes: true })) {
    if (!item.isFile() || !/\.(js|ttf|woff2?)$/.test(item.name)) continue;
    const source = join(item.parentPath, item.name);
    const file = join(target, relative(web, source));
    await mkdir(dirname(file), { recursive: true });
    await copyFile(source, file);
  }
}
const wasm = join(dirname(require.resolve('@mediapipe/tasks-vision')), 'wasm');
const pose = join(target, 'pose-assets');
await mkdir(pose, { recursive: true });
for (const name of await readdir(wasm)) await copyFile(join(wasm, name), join(pose, name));
await writeFile(join(pose, modelFile), model);
