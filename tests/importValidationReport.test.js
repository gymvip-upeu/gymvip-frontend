import test from 'node:test';
import assert from 'node:assert/strict';
import { buildValidationReport } from '../src/domain/model/importValidationReport.js';

const preview = rows => ({ totalRecords: rows.length, sampleRowsBySheet: { MIEMBROS: rows } });
test('reports every row and each real cause across the complete batch', () => {
  const rows = Array.from({ length: 1290 }, (_, index) => ({ rowNumber: index + 2,
    entityCode: 'empresa-qa', status: index < 1140 ? 'ERROR' : 'PENDING_APPROVAL',
    issues: index < 1140 ? ['El país no se reconoce.'] : ['Es necesaria la aprobación empresarial.'],
    data: { empresa_codigo: 'empresa-qa', sede_codigo: 'centro', nombres: 'No exportar', numero_documento: '00001234', correo: 'persona@example.test' } }));
  const csv = buildValidationReport(preview(rows));
  assert.ok(csv.startsWith('\uFEFF'));
  assert.equal(csv.trim().split('\r\n').length, 1291);
  for (const header of ['Empresa', 'Sede', 'Hoja', 'Campo', 'Código de error', 'Mensaje', 'Corrección sugerida', 'Tipo de dependencia', 'Acción requerida']) assert.ok(csv.includes(header));
  assert.ok(csv.includes('El país no se reconoce.'));
  assert.ok(csv.includes('COMPANY_APPROVAL_REQUIRED'));
  for (const privateValue of ['No exportar', '00001234', 'persona@example.test']) assert.ok(!csv.includes(privateValue));
});
test('escapes quoted multiline causes and neutralizes spreadsheet formulas', () => {
  const csv = buildValidationReport(preview([{ rowNumber: 2, entityCode: '=HYPERLINK("x")', status: 'ERROR',
    data: { sede_codigo: ' \t+cmd' }, issues: ['Campo "país", inválido\nRevísalo. Contacto persona@example.test, DNI 12345678.'] }]));
  assert.ok(csv.includes('[código inválido]'));
  assert.ok(csv.includes('""país"", inválido\nRevísalo.'));
  assert.ok(!csv.includes('persona@example.test'));
  assert.ok(!csv.includes('12345678'));
  const formula = buildValidationReport(preview([{rowNumber:2,status:'ERROR',data:{},issues:['=HYPERLINK("x")']}]));
  assert.ok(formula.includes("'=HYPERLINK"));
});
test('uses structured diagnostics and exclusions without exporting received PII', () => {
  const csv = buildValidationReport(preview([{ rowNumber: 2, entityCode: 'qa', status: 'ERROR', data: {},
    diagnostics: [{ field: 'pais', code: 'INVALID_COUNTRY_CODE', message: 'País inválido', suggestion: 'PE', dependencyType: 'NONE', requiredAction: 'CORRECT' },
      { field: 'correo', code: 'INVALID_EMAIL', message: 'Correo inválido', suggestion: 'persona@example.test' }] }]),
  [{ sheetName: 'MIEMBROS', rowNumber: 2, action: 'EXCLUDE' }]);
  assert.ok(csv.includes('INVALID_COUNTRY_CODE'));
  assert.ok(csv.includes('EXCLUDED'));
  assert.ok(csv.includes('PE'));
  assert.ok(!csv.includes('persona@example.test'));
  assert.equal(csv.trim().split('\r\n').length, 3);
});
test('refuses a truncated sample instead of silently exporting a partial report', () => {
  assert.throws(() => buildValidationReport({ totalRecords: 1290, sampleRowsBySheet: { MIEMBROS: [] } }), /complet/i);
});

test('invalid context codes and spaced phones never leak into the report', () => {
  const csv=buildValidationReport(preview([{rowNumber:2,status:'ERROR',data:{empresa_codigo:'Nombre Apellido',sede_codigo:'+51 912 345 678'},
    issues:['Teléfono inválido: +51 912 345 678.']} ]));
  assert.ok(!csv.includes('Nombre Apellido'));
  assert.ok(!csv.includes('912 345 678'));
  assert.ok(csv.includes('[código inválido]'));
});
