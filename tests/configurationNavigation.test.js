import test from 'node:test';
import assert from 'node:assert/strict';
import { getConfigurationEntries, canOpenConfiguration, regroupAdministrationNavigation, navigationItemMatches } from '../src/domain/policy/configurationNavigation.js';

test('configuración agrupa los destinos permitidos y reserva diagnóstico para SUPER_ADMIN', () => {
  const ids = role => getConfigurationEntries({roles:[role]}).map(item=>item.id);
  assert.deepEqual(ids('SUPER_ADMIN'),['staff','branches','integrations','dataImport','privacyRequests']);
  for(const role of ['ADMIN_EMPRESA','GERENTE_GENERAL','GERENTE_SEDE','RECEPCION','RECURSOS_HUMANOS','CONTADOR','AUDITOR_EMPRESA','SOPORTE_PLATAFORMA','ENTRENADOR','CLIENTE']) {
    assert.equal(ids(role).includes('integrations'),false,role);assert.equal(ids(role).includes('monitoring'),false,role);assert.equal(ids(role).includes('privacyRequests'),false,role);
  }
  assert.equal(ids('RECEPCION').includes('staff'),false);
  assert.deepEqual(ids('RECURSOS_HUMANOS'),['staff']);
  for (const role of ['GERENTE_GENERAL', 'GERENTE_SEDE']) assert.equal(ids(role).includes('dataImport'), true, role);
  for (const role of ['RECEPCION', 'AUDITOR_EMPRESA', 'RECURSOS_HUMANOS']) assert.equal(ids(role).includes('dataImport'), false, role);
  assert.equal(canOpenConfiguration({roles:['AUDITOR_EMPRESA']}),false);
});

test('el menú separa análisis y plataforma sin duplicar destinos de Configuración', () => {
  const itemIds=['support','reports','staff','hr','branches','commercialProfile','commercialChanges','platformDashboard','platformRequests','platformLicenses','platformSimulator','dataImport','integrations','monitoring','settings'];
  const groups=regroupAdministrationNavigation([{id:'members',items:[{id:'clients'}]},{id:'administration',items:itemIds.map(id=>({id}))}],{roles:['SUPER_ADMIN']},{organizationId:'selected-company'});
  assert.equal(groups.some(g=>g.label==='ANÁLISIS Y PLATAFORMA'),false);
  assert.equal(groups.some(g=>g.id==='analysis'),true);
  assert.equal(groups.find(g=>g.id==='platform').items.length,4);
  assert.deepEqual(groups.find(g=>g.id==='configuration').items.map(i=>i.id),['staff','branches','integrations','dataImport','privacyRequests','settings']);
  const ids=groups.flatMap(g=>g.items.map(i=>i.id));assert.equal(new Set(ids).size,ids.length);
  for(const id of ['staff','branches','dataImport','integrations','privacyRequests']) assert.equal(ids.includes(id),true);
  const configuration=groups.find(g=>g.id==='configuration');
  assert.equal(configuration.items.some(i=>navigationItemMatches(i,'integrations')),true);
  assert.equal(configuration.items.some(i=>navigationItemMatches(i,'reports')),false);
  assert.equal(configuration.items.at(-1).label,'Reglas y recordatorios');
});

 test('cada rol y sus alias reciben exclusivamente sus destinos en el sidebar',()=>{
   const raw=[{id:'administration',items:[{id:'settings'}]}];
   for(const role of ['SUPER_ADMIN','ADMIN_EMPRESA','GERENTE_GENERAL','GERENTE_SEDE','RECEPCION','RECURSOS_HUMANOS','CONTADOR','AUDITOR_EMPRESA','SOPORTE_PLATAFORMA','ENTRENADOR','CLIENTE','ADMIN','GERENTE','AUDITOR']) {
     const user={roles:[role]},entries=getConfigurationEntries(user);
     const group=regroupAdministrationNavigation(raw,user).find(g=>g.id==='configuration');
     const expected=entries.map(e=>e.id);
     const actual=(group?.items||[]).filter(e=>e.id!=='settings').map(e=>e.id);
     assert.deepEqual(actual,expected,role);
     assert.equal(new Set(group?.items.map(e=>e.id)).size,group?.items.length||0,role);
     if(role!=='SUPER_ADMIN') for(const id of ['integrations','privacyRequests']) assert.equal(actual.includes(id),false,role);
   }
   assert.equal(regroupAdministrationNavigation(raw,null).some(g=>g.id==='configuration'),false);
 });

test('SUPER_ADMIN operational sidebar follows explicit company context',()=>{
 const raw=[{id:'operations',items:[{id:'attendance'}]},{id:'sales',items:[{id:'plans'}]},
  {id:'administration',items:[{id:'reports'},{id:'hr'},{id:'platformDashboard'}]}];
 const actor={roles:['SUPER_ADMIN']};
 assert.equal(regroupAdministrationNavigation(raw,actor).some(g=>g.id==='operations'),false);
 const selected=regroupAdministrationNavigation(raw,actor,{organizationId:'selected'});
 assert.equal(selected.some(g=>g.id==='operations'),true);
 assert.equal(selected.some(g=>g.id==='analysis'),true);
});
