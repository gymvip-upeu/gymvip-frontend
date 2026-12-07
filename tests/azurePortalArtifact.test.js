import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync, unlinkSync, truncateSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createPortalManifest, portalBuildEnvironment } from '../scripts/build-azure-portal.mjs';

const sha = 'a'.repeat(40);
function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'gymvip-portal-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  mkdirSync(join(directory, 'assets'));
  writeFileSync(join(directory, 'index.html'), '<div id="root"></div>');
  writeFileSync(join(directory, 'assets', 'app-12345678.js'), 'export const app = true;');
  return directory;
}

test('portal manifest binds every public file to a frontend commit and deterministic hash', t => {
  const directory = fixture(t);
  const manifest = createPortalManifest(directory, sha);
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.sourceSha, sha);
  assert.equal(manifest.apiBaseUrl, '');
  assert.deepEqual(manifest.files.map(file => file.path), ['assets/app-12345678.js', 'index.html']);
  assert.equal(manifest.files[1].sha256, createHash('sha256').update('<div id="root"></div>').digest('hex'));
  assert.equal(manifest.files[1].sizeBytes, Buffer.byteLength('<div id="root"></div>'));
  assert.deepEqual(manifest, createPortalManifest(directory, sha));
});

test('portal routes include login, recovery and canonical pages but exclude API and assets', t => {
  const manifest = createPortalManifest(fixture(t), sha);
  for (const path of ['/', '/login', '/activar-cuenta', '/restablecer-contrasena', '/personal', '/plataforma/solicitudes']) {
    assert.ok(manifest.routes.includes(path), path);
  }
  assert.ok(manifest.routes.every(path => !/^\/(api|health|actuator|assets)(\/|$)/.test(path)));
  assert.equal(new Set(manifest.routes).size, manifest.routes.length);
  assert.equal(manifest.headers['Cache-Control'], 'no-store');
  assert.match(manifest.headers['Content-Security-Policy'], /frame-ancestors 'none'/);
});

for (const name of ['.env', 'private.map', 'credentials.pem', 'backup.dump', 'runtime.properties', 'secret.json']) {
  test(`portal refuses unexpected or private output: ${name}`, t => {
    const directory = fixture(t);
    writeFileSync(join(directory, name), 'must not ship');
    assert.throws(() => createPortalManifest(directory, sha), /PUBLIC_FILE_REJECTED/);
  });
}

test('portal refuses a source reference which cannot identify a full commit', t => {
  assert.throws(() => createPortalManifest(fixture(t), 'develop'), /FULL_SOURCE_SHA_REQUIRED/);
});

test('portal refuses incomplete and oversized artifacts', t => {
  const directory = fixture(t);
  unlinkSync(join(directory, 'index.html'));
  assert.throws(() => createPortalManifest(directory, sha), /PORTAL_INDEX_REQUIRED/);
  writeFileSync(join(directory, 'index.html'), '');
  assert.throws(() => createPortalManifest(directory, sha), /PUBLIC_SIZE_REJECTED/);
  truncateSync(join(directory, 'index.html'), 20_000_001);
  assert.throws(() => createPortalManifest(directory, sha), /PUBLIC_SIZE_REJECTED/);
});

test('Azure Vite mode ignores local dotenv and disables authenticated Sentry uploads', async t => {
  const old = process.env.GYMVIP_AZURE_PORTAL_BUILD;
  process.env.GYMVIP_AZURE_PORTAL_BUILD = 'true';
  t.after(() => { if (old === undefined) delete process.env.GYMVIP_AZURE_PORTAL_BUILD; else process.env.GYMVIP_AZURE_PORTAL_BUILD = old; });
  const { default: configuration } = await import('../vite.config.js');
  const result = configuration({ mode: 'azure' });
  assert.equal(result.envDir, false);
  assert.equal(result.build.sourcemap, false);
});

test('portal environment cannot inherit private Vite, Sentry or cloud configuration', () => {
  const env = portalBuildEnvironment({ PATH: 'tools', SystemRoot: 'Windows', VITE_API_BASE_URL: 'https://wrong.invalid',
    SENTRY_AUTH_TOKEN: 'private-token', VITE_DB_PASSWORD: 'private-db', AZURE_CLIENT_SECRET: 'private-cloud',
    NODE_OPTIONS: '--require unexpected.cjs' });
  assert.equal(env.PATH, 'tools');
  assert.equal(env.SystemRoot, 'Windows');
  assert.equal(env.VITE_API_BASE_URL, '');
  assert.equal(env.GYMVIP_AZURE_PORTAL_BUILD, 'true');
  for (const key of ['SENTRY_AUTH_TOKEN', 'VITE_DB_PASSWORD', 'AZURE_CLIENT_SECRET', 'NODE_OPTIONS']) assert.equal(env[key], undefined);
});

test('portal rejects symbolic links instead of following files outside the build', { skip: process.platform === 'win32' }, t => {
  const directory = fixture(t);
  symlinkSync('/etc/passwd', join(directory, 'assets', 'external.js'));
  assert.throws(() => createPortalManifest(directory, sha), /PUBLIC_FILE_REJECTED/);
});
