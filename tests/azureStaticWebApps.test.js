import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const config = JSON.parse(readFileSync(new URL('../public/staticwebapp.config.json', import.meta.url), 'utf8'));
const workflowPath = new URL('../.github/workflows/azure-static-web-apps.yml', import.meta.url);

test('Azure SPA fallback never substitutes HTML for API or missing static resources', () => {
  assert.equal(config.navigationFallback.rewrite, '/index.html');
  for (const excluded of ['/api', '/api/*', '/assets/*']) {
    assert.ok(config.navigationFallback.exclude.includes(excluded), `Missing exclusion: ${excluded}`);
  }
  assert.ok(config.navigationFallback.exclude.some(pattern => pattern.includes('map')));
  assert.equal(config.responseOverrides?.['404']?.rewrite, undefined);
});

test('Azure keeps HTML fresh and caches only fingerprinted Vite assets immutably', () => {
  assert.equal(config.globalHeaders['Cache-Control'], 'no-store');
  const assetRule = config.routes.find(rule => rule.route === '/assets/*');
  assert.equal(assetRule.headers['Cache-Control'], 'public, max-age=31536000, immutable');
  assert.equal(config.routes.filter(rule => /immutable/.test(rule.headers?.['Cache-Control'] || '')).length, 1);
});

test('Azure retains defensive headers without advertising cross-origin API access', () => {
  assert.equal(config.globalHeaders['X-Content-Type-Options'], 'nosniff');
  assert.equal(config.globalHeaders['X-Frame-Options'], 'DENY');
  assert.match(config.globalHeaders['Content-Security-Policy'], /frame-ancestors 'none'/);
  assert.ok(Object.keys(config.globalHeaders).every(header => !/^access-control-/i.test(header)));
});

test('Azure publication requires explicit opt-in on develop and the approved exact commit', () => {
  assert.ok(existsSync(workflowPath), 'Missing manual Azure publication workflow');
  const workflow = readFileSync(workflowPath, 'utf8');
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(workflow, /^\s{2}(push|pull_request|pull_request_target|workflow_run):/m);
  assert.match(workflow, /github\.ref == 'refs\/heads\/develop'/);
  assert.match(workflow, /vars\.AZURE_SWA_DEPLOY_ENABLED == 'true'/);
  assert.match(workflow, /environment: azure-static-web-apps/);
  assert.match(workflow, /getBranch\(/);
  assert.match(workflow, /listWorkflowRuns\b/);
  assert.match(workflow, /run\.head_sha === sha/);
  assert.match(workflow, /run\.conclusion === 'success'/);
  assert.match(workflow, /ref: \$\{\{ inputs\.sha \}\}/);
  assert.match(workflow, /persist-credentials: false/);
});

test('Azure CI gate rejects failed, pending, foreign or obsolete commits offline', async () => {
  assert.ok(existsSync(workflowPath), 'Missing manual Azure publication workflow');
  const workflow = readFileSync(workflowPath, 'utf8');
  const script = workflow.match(/          script: \|\n((?:            .*\n)+)/)?.[1]
    .split('\n').map(line => line.slice(12)).join('\n');
  assert.ok(script, 'Missing executable CI verification');
  const sha = 'a'.repeat(40);
  const execute = new Function('github', 'context', 'process', `return (async () => {${script}})()`);
  const run = { head_sha: sha, conclusion: 'success', status: 'completed', run_number: 1, run_attempt: 1 };
  const gate = (head, runs, requested = sha) => execute({
    rest: { repos: { getBranch: async () => ({ data: { commit: { sha: head } } }) }, actions: { listWorkflowRuns: () => {} } },
    paginate: async (_method, filters) => {
      assert.equal(filters.head_sha, sha);
      assert.equal(filters.event, 'push');
      assert.equal(filters.branch, 'develop');
      return runs;
    },
  }, { repo: { owner: 'fixture', repo: 'frontend' } }, { env: { TARGET_SHA: requested } });
  await assert.doesNotReject(gate(sha, [run]));
  await assert.rejects(gate('b'.repeat(40), [run]), /HEAD/);
  await assert.rejects(gate(sha, []), /Falta CI/);
  await assert.rejects(gate(sha, [{ ...run, conclusion: 'failure' }]), /Falta CI/);
  await assert.rejects(gate(sha, [{ ...run, head_sha: 'b'.repeat(40) }]), /Falta CI/);
  await assert.rejects(gate(sha, [run, { ...run, run_number: 2, status: 'in_progress', conclusion: null }]), /Falta CI/);
  await assert.rejects(gate(sha, [run], 'invalid'), /SHA Git completo/);
});

test('Azure uploads only checked static output using a dedicated environment secret', () => {
  assert.ok(existsSync(workflowPath), 'Missing manual Azure publication workflow');
  const workflow = readFileSync(workflowPath, 'utf8');
  assert.match(workflow, /secrets\.AZURE_STATIC_WEB_APPS_API_TOKEN/);
  assert.match(workflow, /app_location: dist/);
  assert.match(workflow, /skip_app_build: true/);
  assert.match(workflow, /skip_api_build: true/);
  assert.match(workflow, /production_branch: develop/);
  assert.match(workflow, /npm test/);
  assert.match(workflow, /npm run build/);
  assert.doesNotMatch(workflow, /pull-requests: write|contents: write|id-token: write/);
});
