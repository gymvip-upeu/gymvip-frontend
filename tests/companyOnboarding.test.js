import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const modelUrl = new URL('../src/domain/model/companyOnboarding.js', import.meta.url);
const ruc = '20999000003';
const requestId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const company = { requestId, ruc, commercialName: ' Test gym ', city: 'Lima', district: 'Lima', contactName: ' Test Owner ', contactEmail: ' owner@example.test ', contactPhone: '999999999', branchesCount: 1, estimatedMembers: 100, requestedPlanCode: 'PRO', startTrial: true, contactAuthorized: true };

test('B2B: RUC verifica checksum y el alta administrativa no acepta permisos empresariales', async () => {
  assert.ok(fs.existsSync(modelUrl), 'Falta el modelo B2B');
  const { isValidRuc, canCreateCompany } = await import(modelUrl);
  assert.equal(isValidRuc(ruc), true);
  for (const invalid of ['20999000004', '1234567890', '１２３４５６７８９０１', 'abc']) assert.equal(isValidRuc(invalid), false);
  assert.equal(canCreateCompany({ roles: ['SUPER_ADMIN'] }), true);
  for (const role of ['ADMIN_EMPRESA', 'GERENTE_SEDE', 'ADMIN', 'RECEPCION', 'SOPORTE_PLATAFORMA', 'CLIENTE']) assert.equal(canCreateCompany({ roles: [role] }), false, role);
  assert.equal(canCreateCompany({ roles: ['SUPER_ADMIN'], mfaEnrollmentRequired: true }), false);
});

test('B2B: creación requiere autorización, conserva UUID y no inventa aceptación legal', async () => {
  assert.ok(fs.existsSync(modelUrl), 'Falta el modelo B2B');
  const { companyCreationPayload, companyApprovalPayload } = await import(modelUrl);
  assert.throws(() => companyCreationPayload({ ...company, contactAuthorized: false }), /autoriza|contacto/i);
  assert.throws(() => companyCreationPayload({ ...company, ruc: '123' }), /RUC/);
  const before = JSON.stringify(company);
  const payload = companyCreationPayload(company);
  assert.equal(payload.requestId, requestId);
  assert.equal(payload.contactEmail, 'owner@example.test');
  assert.equal(payload.commercialName, 'Test gym');
  assert.equal(Object.hasOwn(payload, 'legalAccepted'), false);
  assert.equal(JSON.stringify(company), before);
  assert.deepEqual(companyApprovalPayload(requestId, true), { requestId, contactAuthorized: true });
});

test('B2B: caso de uso rechaza RUC inválido sin consultar proveedor', async () => {
  const { createSaasPlatformUseCases } = await import('../src/domain/usecase/saasPlatformUseCases.js');
  const { SAAS_PLATFORM_OPERATIONS } = await import('../src/domain/repository/saasPlatformRepository.js');
  let calls = 0;
  const repository = Object.fromEntries(SAAS_PLATFORM_OPERATIONS.map(name => [name, async () => { calls++; }]));
  const cases = createSaasPlatformUseCases(repository);
  assert.equal(typeof cases.lookupCompanyRucApi, 'function', 'Falta el caso de uso RUC');
  await assert.rejects(cases.lookupCompanyRucApi('123'), /RUC/);
  assert.equal(calls, 0);
});

test('B2B: alta admite cero socios y rechaza cantidades fuera del contrato', async () => {
  const { companyCreationPayload } = await import(modelUrl);
  assert.equal(companyCreationPayload({ ...company, estimatedMembers: 0 }).estimatedMembers, 0);
  for (const estimatedMembers of ['', 1000001, -1, 1.5]) {
    assert.throws(() => companyCreationPayload({ ...company, estimatedMembers }), /cantidades/);
  }
  assert.throws(() => companyCreationPayload({ ...company, branchesCount: 101 }), /cantidades/);
});

test('B2B: aprobación no confirma una empresa sin identificador', async () => {
  const { approveCompanyRequestApi } = await import('../src/data/remote/saasPlatformApi.js');
  const previous = globalThis.fetch;
  globalThis.fetch = async url => Response.json(String(url).endsWith('/legal/documents') ? [] : { status: 'APROBADA' });
  try {
    await assert.rejects(approveCompanyRequestApi('token', 'request-a', true, { requestId, contactAuthorized:true }), /confirmar/);
  } finally { globalThis.fetch = previous; }
});

test('B2B: adaptador público no envía bearer y descarta RUC ajeno', async () => {
  const api = await import('../src/data/remote/saasPlatformApi.js');
  assert.equal(typeof api.lookupCompanyRucApi, 'function', 'Falta adaptador público RUC');
  const previous = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => { calls.push({ url, options }); return { ok: true, status: 200, json: async () => ({ success: true, code: 'FOUND', ruc, businessName: 'Synthetic company', fiscalStatus: 'ACTIVO', fiscalCondition: 'HABIDO', address: 'Test address', source: 'APIPERUDEV' }) }; };
  try {
    const lookup = await api.lookupCompanyRucApi(ruc);
    assert.equal(lookup.businessName, 'Synthetic company');
    assert.equal(new URL(calls[0].url, 'https://example.test').pathname, '/api/v1/public/company-ruc/lookup');
    assert.equal(calls[0].options.method, 'POST');
    assert.equal(calls[0].options.credentials, 'omit');
    assert.equal(calls[0].options.headers.Authorization, undefined);
    assert.deepEqual(JSON.parse(calls[0].options.body), { ruc });
    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ success: true, code: 'FOUND', ruc: 'other', businessName: 'Other company' }) });
    await assert.rejects(api.lookupCompanyRucApi(ruc), /confirmar|consulta/);
  } finally { globalThis.fetch = previous; }
});

test('B2B: aprobación opcional conserva comando exacto y contrato legado sin body', async () => {
  const { approveCompanyRequestApi } = await import('../src/data/remote/saasPlatformApi.js');
  const previous = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return Response.json(String(url).endsWith('/legal/documents') ? [] : { requestId: 'request-a', organizationId: 'organization-a', status: 'APROBADA' });
  };
  try {
    const command = { requestId, contactAuthorized: true };
    await approveCompanyRequestApi('token', 'request-a', true, command);
    await approveCompanyRequestApi('token', 'request-a', true, command);
    const checks = calls.filter(({ url }) => String(url).endsWith('/legal/documents'));
    assert.equal(checks.length, 2);
    assert.ok(checks.every(({ options }) => options.cache === 'no-store' && !options.headers.Authorization));
    await approveCompanyRequestApi('token', 'request-a');
    const writes = calls.filter(({ options }) => options.method === 'POST');
    assert.equal(writes.length, 3);
    assert.deepEqual(JSON.parse(writes[0].options.body), command);
    assert.equal(writes[0].options.body, writes[1].options.body);
    assert.equal(writes[2].options.body, undefined);
  } finally { globalThis.fetch = previous; }
});

test('B2B: el alta distingue ruta ausente, campos rechazados y respuesta incierta', async () => {
  const { createOrganizationApi, lookupCompanyRucApi, approveCompanyRequestApi } = await import('../src/data/remote/saasPlatformApi.js');
  const previous = globalThis.fetch;
  try {
    const calls = [];
    globalThis.fetch = async (url, options) => {
      calls.push({ url, options });
      return Response.json({ code: 'ENDPOINT_NOT_FOUND' }, { status: 404 });
    };
    await assert.rejects(lookupCompanyRucApi(ruc), { message: /consulta de RUC.*versión/i, retrySameCommand: false });
    await assert.rejects(createOrganizationApi('token', company), { message: /alta de empresas.*versión/i, retrySameCommand: false });
    await assert.rejects(approveCompanyRequestApi('token', 'request-a', true, { requestId, contactAuthorized: true }), { message: /aprobación.*versión/i, retrySameCommand: false });
    assert.ok(calls.every(({ url }) => !String(url).includes('/approve')));

    globalThis.fetch = async () => Response.json({ code: 'DOCUMENT_NOT_FOUND' }, { status: 404 });
    await assert.rejects(lookupCompanyRucApi(ruc), { message: /No encontramos ese RUC/, retrySameCommand: false });

    globalThis.fetch = async () => Response.json({ code: 'VALIDATION_ERROR', details: [{ field: 'contactEmail', message: 'Contenido privado de prueba' }] }, { status: 400 });
    await assert.rejects(createOrganizationApi('token', company), error => /correo del administrador/i.test(error.message)
      && !error.message.includes('Contenido privado') && error.retrySameCommand === false);

    globalThis.fetch = async () => { throw new TypeError('fetch http://privado.test'); };
    await assert.rejects(createOrganizationApi('token', company), error => !error.message.includes('privado.test') && error.retrySameCommand === true);
  } finally { globalThis.fetch = previous; }
});

test('B2B: confirma la solicitud correcta y orienta el próximo paso del operador', async () => {
  const { approveCompanyRequestApi } = await import('../src/data/remote/saasPlatformApi.js');
  const { companyCreationIssue } = await import(modelUrl);
  const previous = globalThis.fetch;
  const command = { requestId, contactAuthorized: true };
  try {
    globalThis.fetch = async url => Response.json(String(url).endsWith('/legal/documents') ? [] : { organizationId: 'organization-a', requestId: 'request-b' });
    await assert.rejects(approveCompanyRequestApi('token', 'request-a', true, command), { message: /confirmar la aprobación/, retrySameCommand: true });
    assert.match(companyCreationIssue({ ...company, district: '' }), /distrito/i);
    assert.match(companyCreationIssue({ ...company, contactAuthorized: false }), /autoriza/i);
    assert.equal(companyCreationIssue(company), '');
  } finally { globalThis.fetch = previous; }
});
