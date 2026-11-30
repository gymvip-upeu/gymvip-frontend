import test from 'node:test';
import assert from 'node:assert/strict';
import { getConfigurationEntries, canOpenConfiguration, regroupAdministrationNavigation, navigationItemMatches } from '../src/services/configurationNavigation.js';

test('configuración agrupa los cinco destinos pedidos y reserva diagnóstico para SUPER_ADMIN', () => {
  const ids = role => getConfigurationEntries({roles:[role]}).map(item=>item.id);
  assert.deepEqual(ids('SUPER_ADMIN'),['staff','branches','integrations','dataImport','monitoring','privacyRequests']);
  for(const role of ['ADMIN_EMPRESA','GERENTE_GENERAL','GERENTE_SEDE','RECEPCION','RECURSOS_HUMANOS','CONTADOR','AUDITOR_EMPRESA','SOPORTE_PLATAFORMA','ENTRENADOR','CLIENTE']) {
    assert.equal(ids(role).includes('integrations'),false,role);assert.equal(ids(role).includes('monitoring'),false,role);assert.equal(ids(role).includes('privacyRequests'),false,role);
  }
  assert.equal(ids('RECEPCION').includes('staff'),false);
  assert.deepEqual(ids('RECURSOS_HUMANOS'),['staff']);
  assert.equal(canOpenConfiguration({roles:['AUDITOR_EMPRESA']}),false);
});

test('el menú separa análisis y plataforma sin duplicar destinos de Configuración', () => {
  const itemIds=['support','reports','staff','hr','branches','commercialProfile','commercialChanges','platformDashboard','platformRequests','platformLicenses','platformSimulator','dataImport','integrations','monitoring','settings'];
  const groups=regroupAdministrationNavigation([{id:'members',items:[{id:'clients'}]},{id:'administration',items:itemIds.map(id=>({id}))}]);
  assert.equal(groups.some(g=>g.label==='ANÁLISIS Y PLATAFORMA'),false);
  assert.deepEqual(groups.find(g=>g.id==='analysis').items.map(i=>i.id),['reports']);
  assert.equal(groups.find(g=>g.id==='platform').items.length,4);
  assert.deepEqual(groups.find(g=>g.id==='configuration').items.map(i=>i.id),['settings']);
  const ids=groups.flatMap(g=>g.items.map(i=>i.id));assert.equal(new Set(ids).size,ids.length);
  for(const id of ['staff','branches','dataImport','integrations','monitoring']) assert.equal(ids.includes(id),false);
  const configuration=groups.find(g=>g.id==='configuration').items[0];
  assert.equal(navigationItemMatches(configuration,'integrations'),true);
  assert.equal(navigationItemMatches(configuration,'reports'),false);
});
