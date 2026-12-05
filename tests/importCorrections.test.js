import test from 'node:test';
import assert from 'node:assert/strict';
import { updateImportDecision, toggleImportExclusion, countryCorrectionProposal, editableImportFields } from '../src/domain/policy/importCorrections.js';

test('correction survives exclusion and restoration without changing identity', () => {
  let choices = updateImportDecision([], 'MIEMBROS', 2, { pais: 'PE' });
  choices = toggleImportExclusion(choices, 'MIEMBROS', 2);
  assert.equal(choices[0].action, 'EXCLUDE');
  choices = toggleImportExclusion(choices, 'MIEMBROS', 2);
  assert.equal(choices[0].action, 'CORRECT');
  assert.deepEqual(choices[0].fieldOverrides, { pais: 'PE' });
  assert.throws(() => updateImportDecision(choices, 'MIEMBROS', 2, { empresa_codigo: 'other' }));
  assert.ok(!editableImportFields('PERSONAL').includes('rol'));
  assert.ok(!editableImportFields('MIEMBROS').includes('numero_documento'));
});
test('inventory correction can change the starting quantity while preserving product and scope', () => {
  assert.deepEqual(editableImportFields('INVENTARIO'), ['cantidad_inicial']);
  assert.deepEqual(updateImportDecision([], 'INVENTARIO', 2, { cantidad_inicial: '12' })[0].fieldOverrides, { cantidad_inicial: '12' });
  for (const field of ['empresa_codigo', 'sede_codigo', 'codigo_barras']) {
    assert.throws(() => updateImportDecision([], 'INVENTARIO', 2, { [field]: 'different' }));
  }
});
test('mass correction proposes all matching rows before applying and respects existing choices', () => {
  const rows = Array.from({ length: 1140 }, (_, i) => ({ rowNumber: i + 2, status: 'ERROR', data: { pais: i % 2 ? ' Perú ' : 'Peru' } }));
  rows.push({ rowNumber: 1142, status: 'ERROR', data: { pais: 'Atlantis' } });
  const proposal = countryCorrectionProposal({ sampleRowsBySheet: { MIEMBROS: rows } }, []);
  assert.equal(proposal.length, 1140);
  assert.equal(proposal[0].fieldOverrides.pais, 'PE');
  assert.equal(countryCorrectionProposal({ sampleRowsBySheet: { MIEMBROS: rows } }, [{ sheetName: 'MIEMBROS', rowNumber: 2, action: 'EXCLUDE' }]).length, 1139);
});
