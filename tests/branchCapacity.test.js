import test from 'node:test';
import assert from 'node:assert/strict';
import { createOperationalUseCases } from '../src/domain/usecase/operationalUseCases.js';
import { OPERATIONAL_OPERATIONS } from '../src/domain/repository/operationalRepository.js';

test('branch capacity rejects invalid or excessive values before calling its repository', async () => {
  const calls = [];
  const repository = Object.fromEntries(OPERATIONAL_OPERATIONS.map(name => [name, async () => null]));
  repository.createEnterpriseBranch = async body => { calls.push(body); return { id: 'branch', code: body.code }; };
  const useCases = createOperationalUseCases(repository);
  const draft = { name:'Sede', city:'Lima', district:'Los Olivos', address:'Dirección de prueba', code:'SE-AB2345' };
  for (const capacity of [0, -1, 1.5, 100001, '150', '2e3', Number.NaN, Number.POSITIVE_INFINITY]) {
    await assert.rejects(useCases.createEnterpriseBranch({ ...draft, capacity }, 'token', 'company'), /aforo/i);
  }
  assert.equal(calls.length, 0);
  await useCases.createEnterpriseBranch({ ...draft, capacity:250 }, 'token', 'company');
  assert.equal(calls[0].capacity,250);
});
