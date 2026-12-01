import test from 'node:test';
import assert from 'node:assert/strict';
import * as environment from '../src/config/environment.js';

test('API base admite origen o prefijo v1 sin duplicar el contrato REST', () => {
  assert.equal(typeof environment.normalizeApiBaseUrl, 'function');
  for (const value of ['https://api.example.test/', 'https://api.example.test/api/v1/', '  https://api.example.test/api/v1  ']) {
    assert.equal(environment.normalizeApiBaseUrl(value) + '/api/v1/clients', 'https://api.example.test/api/v1/clients');
  }
  assert.equal(environment.normalizeApiBaseUrl(''), '');
  assert.equal(environment.normalizeApiBaseUrl('/gateway/api/v1/'), '/gateway');
});

test('API base rechaza credenciales y esquemas inseguros sin repetir el valor', () => {
  assert.equal(typeof environment.normalizeApiBaseUrl, 'function');
  for (const value of ['https://private:password@example.test', 'javascript:alert(1)', '//other.example.test', 'https://api.example.test?token=private', 'https://api.example.test/#private']) {
    assert.throws(() => environment.normalizeApiBaseUrl(value), error => !error.message.includes('private') && /configuraci/i.test(error.message));
  }
});
