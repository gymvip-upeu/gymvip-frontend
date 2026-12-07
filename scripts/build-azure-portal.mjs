import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { PATH_VIEW_MAP } from '../src/app/routes/routeConfig.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const shaPattern = /^[a-f0-9]{40}$/;
const rootFiles = new Set(['index.html', 'gymvip-logo.jpg', 'staticwebapp.config.json']);
const assetPattern = /^assets\/[a-zA-Z0-9_+-]+-[a-zA-Z0-9_-]{8,}\.(?:js|css|jpg|jpeg|png|webp|svg|ico|woff|woff2)$/;

// This is deployment tooling, outside the product's Clean Architecture layers.
// The server must independently verify this inventory before consuming the package.
export function createPortalManifest(directory, sourceSha) {
  if (!shaPattern.test(sourceSha)) throw new Error('FULL_SOURCE_SHA_REQUIRED');
  const files = [];
  let totalBytes = 0;
  function walk(folder, prefix = '') {
    if (!lstatSync(folder).isDirectory() || lstatSync(folder).isSymbolicLink()) throw new Error('PUBLIC_FILE_REJECTED');
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = prefix + entry.name;
      const full = join(folder, entry.name);
      const info = lstatSync(full);
      if (info.isSymbolicLink()) throw new Error('PUBLIC_FILE_REJECTED');
      if (info.isDirectory() && path === 'assets') { walk(full, 'assets/'); continue; }
      if (!info.isFile() || !(rootFiles.has(path) || assetPattern.test(path))) throw new Error('PUBLIC_FILE_REJECTED');
      if (info.size < 1 || info.size > 20_000_000 || files.length >= 5000) throw new Error('PUBLIC_SIZE_REJECTED');
      const content = readFileSync(full);
      totalBytes += content.length;
      if (totalBytes > 50_000_000) throw new Error('PUBLIC_SIZE_REJECTED');
      files.push({ path, sizeBytes: content.length, sha256: createHash('sha256').update(content).digest('hex') });
    }
  }
  walk(directory);
  if (!files.some(file => file.path === 'index.html')) throw new Error('PORTAL_INDEX_REQUIRED');
  const config = JSON.parse(readFileSync(join(root, 'public/staticwebapp.config.json'), 'utf8'));
  const routes = [...new Set([...Object.keys(PATH_VIEW_MAP), '/login', '/activar-cuenta', '/restablecer-contrasena'])].sort();
  if (routes.some(path => !/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/.test(path) || /^\/(?:api|health|actuator|assets)(?:\/|$)/.test(path))) {
    throw new Error('PORTAL_ROUTE_REJECTED');
  }
  return { schemaVersion: 1, sourceSha, apiBaseUrl: '', routes, headers: config.globalHeaders,
    assetCacheControl: config.routes.find(rule => rule.route === '/assets/*').headers['Cache-Control'],
    files: files.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0) };
}

export function portalBuildEnvironment(parent) {
  const allowed = ['PATH', 'Path', 'SystemRoot', 'SYSTEMROOT', 'WINDIR', 'COMSPEC', 'PATHEXT',
    'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH', 'APPDATA', 'LOCALAPPDATA', 'TEMP', 'TMP', 'HOME'];
  return { ...Object.fromEntries(allowed.filter(key => parent[key] !== undefined).map(key => [key, parent[key]])),
    GYMVIP_AZURE_PORTAL_BUILD: 'true', VITE_API_BASE_URL: '',
    VITE_PUBLIC_SITE_URL: 'https://gymvip.vercel.app', NODE_ENV: 'production', CI: 'true' };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const sourceSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  if (!shaPattern.test(sourceSha)) throw new Error('FULL_SOURCE_SHA_REQUIRED');
  const status = execFileSync('git', ['status', '--porcelain=v1', '--untracked-files=all'], { cwd: root, encoding: 'utf8' });
  const sourceTreeClean = status.split(/\r?\n/).filter(Boolean).every(line => line.startsWith('?? graphify-out/'));
  const output = join(root, 'node_modules/.cache/gymvip-azure/package');
  const directory = join(output, 'dist');
  mkdirSync(output, { recursive: true });
  execFileSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--mode', 'azure',
    '--outDir', directory, '--emptyOutDir'], { cwd: root, env: portalBuildEnvironment(process.env), stdio: 'inherit' });
  const manifest = { ...createPortalManifest(directory, sourceSha), sourceTreeClean };
  writeFileSync(join(output, 'portal-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(JSON.stringify({ sourceSha, sourceTreeClean, files: manifest.files.length, apiBaseUrl: '', built: true, deployed: false }));
}
