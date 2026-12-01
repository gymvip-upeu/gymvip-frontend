import test from 'node:test';import assert from 'node:assert/strict';
import { regroupAdministrationNavigation } from '../src/services/configurationNavigation.js';
import { filterOperationalBranches } from '../src/security/enterpriseScope.js';
test('seleccionar empresa no convierte a SUPER_ADMIN en operador del gimnasio',()=>{
 const groups=[{id:'operations',items:[{id:'attendance'}]},{id:'sales',items:[{id:'supplements'}]},{id:'members',items:[{id:'clients'},{id:'coverage'},{id:'memberships'}]},{id:'administration',items:[{id:'platformDashboard'}]}];
 const out=regroupAdministrationNavigation(groups,{roles:['SUPER_ADMIN']},{organizationId:'org'});
 assert.equal(out.some(g=>g.id==='operations'||g.id==='sales'),false);
 assert.deepEqual(out.find(g=>g.id==='members').items.map(i=>i.id),['clients']);
});
test('una sede autorizada por el servidor funciona en cuenta antigua sin asignación en login',()=>{
 const row={id:'sede-a',organizationId:'org-a',status:'ACTIVO'};
 assert.deepEqual(filterOperationalBranches([row],'',false,''),[row]);
 assert.deepEqual(filterOperationalBranches([row,{...row,id:'sede-b'}],'',false,''),[]);
});
