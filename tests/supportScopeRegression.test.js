import test from 'node:test';import assert from 'node:assert/strict';
import { regroupAdministrationNavigation } from '../src/domain/policy/configurationNavigation.js';
import { filterOperationalBranches } from '../src/domain/policy/enterpriseScope.js';
test('SUPER_ADMIN gestiona las áreas de la empresa elegida sin cambiar el acceso global',()=>{
 const groups=[{id:'operations',items:[{id:'attendance'}]},{id:'sales',items:[{id:'supplements'}]},{id:'members',items:[{id:'clients'},{id:'coverage'},{id:'memberships'}]},{id:'administration',items:[{id:'platformDashboard'}]}];
 const out=regroupAdministrationNavigation(groups,{roles:['SUPER_ADMIN']},{organizationId:'org'});
 assert.equal(out.some(g=>g.id==='operations'||g.id==='sales'),true);
 assert.equal(regroupAdministrationNavigation(groups,{roles:['SUPER_ADMIN']}).some(g=>g.id==='operations'||g.id==='sales'),false);
 assert.deepEqual(out.find(g=>g.id==='members').items.map(i=>i.id),['clients','coverage','memberships']);
});
test('una sede autorizada por el servidor funciona en cuenta antigua sin asignación en login',()=>{
 const row={id:'sede-a',organizationId:'org-a',status:'ACTIVO'};
 assert.deepEqual(filterOperationalBranches([row],'',false,''),[row]);
 assert.deepEqual(filterOperationalBranches([row,{...row,id:'sede-b'}],'',false,''),[]);
});
