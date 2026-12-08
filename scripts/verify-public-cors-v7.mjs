import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// Live, anonymous, read-only probe. Never reuse a persistent browser profile.
// Product scripts/assets are blocked; fetched documents retain their real origin/CSP.
const api = 'https://gymvip-api-pilot.salmonwave-b60d55e2.westus.azurecontainerapps.io';
const origins = ['https://gymvip-frontend.vercel.app', 'https://gymvip.vercel.app'];
const paths = ['/api/v1/public/saas-plans', '/api/v1/health/readiness'];
// Explicit bounded diagnostic for a prior portal catalog timeout; no automatic retry.
const portalCatalogOnly = process.argv.includes('--portal-catalog-only');
const browserOrigins = portalCatalogOnly ? origins.slice(0, 1) : origins;
const browserPaths = portalCatalogOnly ? paths.slice(0, 1) : paths;
const outsideOrigin = 'https://cors-v7.example.invalid';
const out = resolve('node_modules/.cache/verify-public-cors-v7');
const evidence = { startedAt: new Date().toISOString(), api, origins: browserOrigins,
  mode: portalCatalogOnly ? 'portal-catalog-only' : 'full',
  policy: { credentials: 'omit', freshContexts: true, applicationScriptsBlocked: true,
    noFormInteraction: true, serviceWorkersBlocked: true }, browser: [], preflight: [], checks: [] };
let browser;

function check(name, passed) { evidence.checks.push({ name, passed: Boolean(passed) }); }
function headersSummary(headers) {
  return { allowOrigin: headers['access-control-allow-origin'] ?? null,
    allowCredentials: headers['access-control-allow-credentials'] ?? null,
    allowMethods: headers['access-control-allow-methods'] ?? null,
    vary: headers.vary ?? null, contentType: headers['content-type'] ?? null };
}

try {
  browser = await chromium.launch({ headless: true,
    ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });
  evidence.browserVersion = browser.version();
  evidence.browserChannel = process.platform === 'win32' ? 'msedge-new-process' : 'bundled-chromium';
  for (const origin of browserOrigins) {
    const context = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: false });
    const item = { origin, observedAt: new Date().toISOString(), network: [], failures: [], blockedAncillaryRequests: 0 };
    evidence.browser.push(item);
    const pending = [];
    await context.route('**/*', route => {
      const request = route.request();
      const url = new URL(request.url());
      const safeApi = url.origin === api && browserPaths.includes(url.pathname) && !url.search &&
        ['GET', 'OPTIONS'].includes(request.method());
      const document = url.origin === origin && request.isNavigationRequest() && request.method() === 'GET';
      if (safeApi || document) return route.continue();
      item.blockedAncillaryRequests++;
      return route.abort('blockedbyclient');
    });
    const page = await context.newPage();
    page.on('response', response => {
      const url = new URL(response.url());
      if (url.origin !== api || !paths.includes(url.pathname)) return;
      pending.push((async () => {
        const requestHeaders = await response.request().allHeaders();
        item.network.push({ path: url.pathname, status: response.status(),
          requestOrigin: requestHeaders.origin ?? null,
          authorizationPresent: Boolean(requestHeaders.authorization),
          cookiePresent: Boolean(requestHeaders.cookie),
          ...headersSummary(await response.allHeaders()) });
      })());
    });
    page.on('requestfailed', request => {
      const url = new URL(request.url());
      if (url.origin === api && paths.includes(url.pathname)) item.failures.push({ path: url.pathname,
        category: request.failure()?.errorText?.includes('ERR_FAILED') ? 'ERR_FAILED' : 'REQUEST_FAILED' });
    });
    page.on('console', message => {
      const text = message.text();
      if (/Content Security Policy|connect-src/i.test(text)) item.cspFailureObserved = true;
      if (/CORS|Access-Control-Allow-Origin/i.test(text)) item.corsFailureObserved = true;
    });
    try {
      const document = await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 45000 });
      item.documentStatus = document?.status() ?? null;
      item.actualOrigin = await page.evaluate(() => location.origin);
      item.initialStorage = await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length }));
      item.initialCookieCount = (await context.cookies()).length;
      if (item.actualOrigin !== origin) throw new Error('UNEXPECTED_DOCUMENT_ORIGIN');
      item.fetches = [];
      for (const path of browserPaths) {
        const result = await page.evaluate(async ({ api, path }) => {
          try {
            const response = await fetch(api + path, { method: 'GET', mode: 'cors', credentials: 'omit',
              cache: 'no-store', signal: AbortSignal.timeout(45000) });
            const body = await response.json();
            return { path, readable: true, status: response.status, type: response.type,
              ...(path.includes('saas-plans') ? { array: Array.isArray(body), count: Array.isArray(body) ? body.length : null }
                : { check: body?.check ?? null, statusValue: body?.status ?? null }) };
          } catch (error) { return { path, readable: false, errorName: error.name }; }
        }, { api, path });
        item.fetches.push(result);
      }
      await Promise.all(pending);
      item.finalCookieCount = (await context.cookies()).length;
      const plans = item.fetches.find(result => result.path === paths[0]);
      const readiness = item.fetches.find(result => result.path === paths[1]);
      check(`${origin}: catalog readable from browser`, plans?.readable && plans.status === 200 && plans.array);
      if (!portalCatalogOnly) check(`${origin}: readiness origin separation`, origin === origins[0]
        ? readiness?.readable && readiness.status === 200 && readiness.check === 'readiness'
        : readiness?.readable === false && item.corsFailureObserved === true);
      check(`${origin}: no target credentials`, item.network.every(request => !request.authorizationPresent && !request.cookiePresent));
      check(`${origin}: initial storage empty`, item.initialStorage.local === 0 && item.initialStorage.session === 0 && item.initialCookieCount === 0);
    } catch (error) {
      item.blocked = { errorName: error.name, category: error.message === 'UNEXPECTED_DOCUMENT_ORIGIN' ? error.message : 'BROWSER_PROBE_UNAVAILABLE' };
      check(`${origin}: browser probe completed`, false);
    } finally { await context.close(); }
  }
} catch (error) {
  evidence.browserUnavailable = { errorName: error.name, category: 'INSTALLED_BROWSER_LAUNCH_FAILED' };
  check('new browser available', false);
} finally { if (browser) await browser.close(); }

// HTTP OPTIONS is separate evidence, including the unrelated origin; never GET it.
for (const origin of portalCatalogOnly ? [] : [...origins, outsideOrigin]) {
  for (const path of paths) {
    const item = { origin, path, observedAt: new Date().toISOString() };
    try {
      const response = await fetch(api + path, { method: 'OPTIONS', redirect: 'error',
        headers: { Origin: origin, 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'content-type' },
        signal: AbortSignal.timeout(45000) });
      item.status = response.status;
      Object.assign(item, headersSummary(Object.fromEntries(response.headers)));
      await response.body?.cancel();
      const allowed = origin !== outsideOrigin && (path === paths[0] || origin === origins[0]);
      check(`${origin} ${path}: preflight policy`, allowed
        ? response.status === 200 && item.allowOrigin === origin &&
          (path === paths[0] ? item.allowCredentials !== 'true' : item.allowCredentials === 'true')
        : response.status === 403 && item.allowOrigin === null);
    } catch (error) { item.errorName = error.name; check(`${origin} ${path}: preflight completed`, false); }
    evidence.preflight.push(item);
  }
}
evidence.finishedAt = new Date().toISOString();
evidence.passed = evidence.checks.every(item => item.passed);
await mkdir(out, { recursive: true });
const file = resolve(out, `result-${evidence.startedAt.replace(/[:.]/g, '-')}.json`);
await writeFile(file, JSON.stringify(evidence, null, 2) + '\n');
console.log(JSON.stringify({ file, ...evidence }, null, 2));
process.exitCode = evidence.passed ? 0 : 1;
