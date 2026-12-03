import test from 'node:test';
import assert from 'node:assert/strict';
import { regroupAdministrationNavigation, getConfigurationEntries } from '../src/domain/policy/configurationNavigation.js';
import { filterSupportTickets } from '../src/presentation/model/supportTicketPresentation.js';
const groups = [{id:'members',items:[{id:'clients'}]},{id:'operations',items:[{id:'attendance'}]},{id:'sales',items:[{id:'supplements'}]},{id:'communications',items:[{id:'communications'}]},{id:'administration',items:[{id:'reports'},{id:'commercialProfile'},{id:'platformDashboard'}]}];
test('la consola global omite operación del gimnasio hasta elegir empresa', () => {
 const global=regroupAdministrationNavigation(groups,{roles:['SUPER_ADMIN']},{});
 for(const id of ['members','operations','sales','communications','analysis','organization']) assert.equal(global.some(g=>g.id===id),false,id);
 const scoped=regroupAdministrationNavigation(groups,{roles:['SUPER_ADMIN']},{organizationId:'company-a'});
 assert.equal(scoped.find(g=>g.id==='members').items[0].label,'Clientes y contactos');
 assert.equal(scoped.some(g=>g.id==='operations'),true);
 assert.equal(regroupAdministrationNavigation(groups,{roles:['ADMIN_EMPRESA']},{}).some(g=>g.id==='members'),true);
});
test('diagnóstico tiene una sola entrada y acepta el enlace antiguo de observabilidad',()=>{
 const entries=getConfigurationEntries({roles:['SUPER_ADMIN']});
 const technical=entries.find(e=>e.id==='integrations');
 assert.deepEqual(technical.activeViews,['monitoring']);
 assert.equal(entries.some(e=>e.id==='monitoring'),false);
});
test('soporte filtra asunto y estado sin mutar datos ni ocultar fechas ausentes',()=>{
 const rows=[{id:'1',subject:'Caja Lima',status:'OPEN',updatedAt:'2026-11-30T10:00:00Z'},{id:'2',subject:'Móvil',status:'RESOLVED',createdAt:'2026-11-29T10:00:00Z'},{id:'3',subject:'Consulta ÁREA',status:'OPEN'}];
 assert.deepEqual(filterSupportTickets(rows,'area','OPEN').map(r=>r.id),['3']);
 assert.deepEqual(filterSupportTickets(rows,'','').map(r=>r.id),['1','2','3']);
 assert.equal(rows[0].id,'1');
 assert.deepEqual(filterSupportTickets(rows,'móvil','OPEN'),[]);
});
