import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const metro = require.resolve('metro/private/Assets');
const source = await readFile(metro,'utf8');
const old = `  const isImageInput = assetInfo.files[0].includes(".zip/")
    ? _fs.default.readFileSync(assetInfo.files[0])
    : assetInfo.files[0];
  const dimensions = isImage ? (0, _imageSize.default)(isImageInput) : null;`;
const fixed = `  const dimensions = isImage
    ? (0, _imageSize.default)(_fs.default.readFileSync(assetInfo.files[0]))
    : null;`;
if (source.includes(old)) await writeFile(metro,source.replace(old,fixed));
else if (!source.includes(fixed)) throw new Error('Metro image handling changed. Check whether this SDK still needs the image-size compatibility patch.');
