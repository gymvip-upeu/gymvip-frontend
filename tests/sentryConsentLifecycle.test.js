import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

test('revocar consentimiento detiene Replay sin envío pendiente antes de cerrar Sentry', async () => {
  let allowed = false;
  const calls = [];
  let configuration;
  const sdk = {
    init: options => { configuration = options; calls.push('init'); },
    browserTracingIntegration: () => ({}),
    replayIntegration: () => ({}),
    getReplay: () => ({ stop: async options => { calls.push(['stop', options]); } }),
    close: async timeout => { calls.push(['close', timeout]); },
  };
  const context = vm.createContext({ console });
  const source = await readFile(new URL('../src/data/telemetry/sentry.js', import.meta.url), 'utf8');
  const module = new vm.SourceTextModule(source, { context });
  await module.link(specifier => {
    const exports = specifier === '@sentry/react' ? sdk : { hasTelemetryConsent: () => allowed };
    return new vm.SyntheticModule(Object.keys(exports), function () {
      for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
    }, { context });
  });
  await module.evaluate();
  await module.namespace.syncSentryConsent();
  assert.deepEqual(calls, []);
  allowed = true;
  await module.namespace.syncSentryConsent();
  assert.deepEqual(calls, ['init']);
  assert.equal(configuration.traceLifecycle, 'static', 'el SDK debe respetar el filtro de consentimiento de transacciones');
  assert.equal(configuration.beforeSendTransaction({spans:[{description:'POST /api/v1/auth/me/email-change/qa-challenge/confirm'}]}), null);
  assert.equal(configuration.beforeSendTransaction({spans:[{data:{'http.url':'https://api.example.test/api/v1/auth/me/email-change/qa-challenge/confirm'}}]}), null);
  allowed = false;
  await module.namespace.syncSentryConsent();
  assert.equal(calls[1][0], 'stop');
  assert.equal(calls[1][1].flush, false);
  assert.deepEqual(calls[2], ['close', 0]);
  assert.equal(configuration.beforeSend({}, {}), null);
  assert.equal(configuration.beforeSendTransaction({}), null);
});
