import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);

async function patch(path, old, fixed) {
  const source = await readFile(path,'utf8');
  if (source.includes(fixed)) return;
  if (source.includes(old)) await writeFile(path,source.replace(old,fixed));
  else throw new Error('Check whether the installed Expo SDK still needs its build compatibility patch for '+path);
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

const webView = dirname(require.resolve('react-native-webview/package.json'));
await patch(join(webView, 'android/src/main/java/com/reactnativecommunity/webview/RNCWebViewClient.java'),
`    public void setIgnoreErrFailedForThisURL(@Nullable String url) {`,
`    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        android.net.Uri url = request.getUrl();
        if (!"GET".equals(request.getMethod()) || !"https".equals(url.getScheme())
                || !"fitledger-ebon.vercel.app".equals(url.getHost()) || url.getPort() != -1) {
            return super.shouldInterceptRequest(view, request);
        }
        String path = url.getEncodedPath();
        if (path == null || !path.matches("/[A-Za-z0-9_./-]+") || path.contains("..")) {
            return super.shouldInterceptRequest(view, request);
        }
        boolean page = path.equals("/form-camera-local") || path.equals("/form-camera-local/");
        if (!page && !path.startsWith("/_expo/") && !path.startsWith("/assets/") && !path.startsWith("/pose-assets/")) {
            return super.shouldInterceptRequest(view, request);
        }
        String asset = page ? "index.html" : path.substring(1);
        try {
            java.io.InputStream stream = view.getContext().getAssets().open("fitledger-camera/" + asset);
            String mime = page ? "text/html"
                    : asset.endsWith(".js") ? "application/javascript"
                    : asset.endsWith(".wasm") ? "application/wasm"
                    : asset.endsWith(".ttf") ? "font/ttf"
                    : asset.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
            WebResourceResponse result = new WebResourceResponse(mime,
                    page || asset.endsWith(".js") ? "UTF-8" : null, stream);
            java.util.Map<String, String> headers = new java.util.HashMap<>();
            headers.put("Cache-Control", "no-store");
            headers.put("Permissions-Policy", "camera=(self), microphone=()");
            result.setResponseHeaders(headers);
            return result;
        } catch (java.io.IOException e) {
            // Keep development and the earlier hosted camera route available when no bundle is installed.
            return super.shouldInterceptRequest(view, request);
        }
    }

    public void setIgnoreErrFailedForThisURL(@Nullable String url) {`);
