import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);

async function patch(path, old, fixed) {
  const source = await readFile(path,'utf8');
  if (source.includes(old)) await writeFile(path,source.replace(old,fixed));
  else if (!source.includes(fixed)) throw new Error('Check whether the installed Expo SDK still needs its build compatibility patch for '+path);
}

await patch(require.resolve('metro/private/Assets'),`  const isImageInput = assetInfo.files[0].includes(".zip/")
    ? _fs.default.readFileSync(assetInfo.files[0])
    : assetInfo.files[0];
  const dimensions = isImage ? (0, _imageSize.default)(isImageInput) : null;`,
`  const dimensions = isImage
    ? (0, _imageSize.default)(_fs.default.readFileSync(assetInfo.files[0]))
    : null;`);

const expoRequire = createRequire(require.resolve('expo/package.json'));
const cli = dirname(expoRequire.resolve('@expo/cli/package.json'));
await patch(join(cli,'build/src/utils/npm.js'),`    await pipeline(stream, transformStream, (0, _tar().extract)({
        cwd,
        filter,
        onentry: (0, _createFileTransform.createEntryResolver)(name),
        strip: strip ?? 1
    }, fileList));`,`    const unpack = (0, _tar().extract)({
        input: transformStream,
        cwd,
        filter,
        onEntry: (0, _createFileTransform.createEntryResolver)(name),
        strip: strip ?? 1
    }, fileList);
    await Promise.all([pipeline(stream, transformStream), unpack]);`);
