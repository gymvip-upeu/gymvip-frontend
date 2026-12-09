import test from 'node:test';
import assert from 'node:assert/strict';
import { canReadCrm, canReadCampaigns } from '../src/domain/policy/crmPolicy.js';

const roles = ['SUPER_ADMIN', 'ADMIN', 'ADMIN_EMPRESA', 'GERENTE', 'GERENTE_GENERAL', 'GERENTE_SEDE', 'RECEPCION', 'CAJERO', 'AUDITOR', 'AUDITOR_EMPRESA'];
const campaignRoles = new Set(['SUPER_ADMIN', 'ADMIN', 'ADMIN_EMPRESA', 'GERENTE', 'GERENTE_GENERAL', 'GERENTE_SEDE', 'AUDITOR', 'AUDITOR_EMPRESA']);
const permissions = ['members.read', 'communications.read'];
const forms = role => [role, 'ROLE_' + role, ' role_' + role.toLowerCase() + ' '];

for (const role of roles) test(`CRM preserves authorized ${role} across canonical and prefixed role forms`, () => {
  for (const value of forms(role)) {
    const actor = { roles: [value], permissions };
    assert.equal(canReadCrm(actor), true, value);
    assert.equal(canReadCampaigns(actor), campaignRoles.has(role), value);
  }
});

for (const role of ['SOPORTE_PLATAFORMA', 'CLIENTE', 'ENTRENADOR', 'MARKETING', 'UNKNOWN']) test(`CRM excludes ${role} even with granular read permissions`, () => {
  for (const value of forms(role)) {
    assert.equal(canReadCrm({ roles: [value], permissions }), false);
    assert.equal(canReadCampaigns({ roles: [value], permissions }), false);
  }
});

for (const support of forms('SOPORTE_PLATAFORMA')) test(`CRM excludes mixed platform support: ${support}`, () => {
  for (const operator of ['ADMIN_EMPRESA', 'ROLE_GERENTE_SEDE', 'SUPER_ADMIN']) {
    assert.equal(canReadCrm({ roles: [support, operator], permissions }), false);
    assert.equal(canReadCampaigns({ roles: [support, operator], permissions }), false);
  }
});

test('CRM requires effective members.read rather than a role default', () => {
  for (const role of roles) for (const value of forms(role)) {
    assert.equal(canReadCrm({ roles: [value], permissions: ['communications.read'] }), false);
    assert.equal(canReadCampaigns({ roles: [value], permissions: ['communications.read'] }), false);
  }
  for (const actor of [null, {}, { permissions }, { roles: ['ROLE_UNKNOWN'], permissions }]) {
    assert.equal(canReadCrm(actor), false);
    assert.equal(canReadCampaigns(actor), false);
  }
});

test('Campaigns additionally require effective communications.read', () => {
  for (const role of campaignRoles) for (const value of forms(role)) {
    const actor = { roles: [value], permissions: ['members.read'] };
    assert.equal(canReadCrm(actor), true);
    assert.equal(canReadCampaigns(actor), false);
  }
});
