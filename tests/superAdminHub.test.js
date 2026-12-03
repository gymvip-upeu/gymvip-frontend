import { sanitizeHubPreferences } from '../src/domain/policy/hubPreferences.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { isSuperAdminHubEnabled, superAdminHubModules, superAdminWorkspaceNavigation } from '../src/presentation/navigation/superAdminHub.js';
import { canAccessRoute } from '../src/domain/policy/routePolicies.js';
import { resolveNavigationDecision } from '../src/app/routes/useRouteNavigation.js';

test('navigation chooses the hub before rendering the login landing and preserves direct routes', () => {
  const platform = { roles: ['SUPER_ADMIN'] };
  const hub = { entryView: 'modules', modules: superAdminHubModules(platform) };
  const legacy = { modules: [] };
  for (const pathname of ['/', '/home', '/Inicio/']) {
    assert.deepEqual(resolveNavigationDecision(platform, hub, pathname), { view: 'modules', replace: true });
  }
  assert.deepEqual(resolveNavigationDecision(platform, hub, '/plataforma/solicitudes'), { view: 'platformRequests', replace: false });
  assert.deepEqual(resolveNavigationDecision(platform, hub, '/mi-perfil'), { view: 'profile', replace: false });
  assert.deepEqual(resolveNavigationDecision(platform, legacy, '/inicio'), { view: 'home', replace: false });
  assert.deepEqual(resolveNavigationDecision({ ...platform, mfaEnrollmentRequired: true }, hub, '/'), { view: 'home', replace: false });
  assert.deepEqual(resolveNavigationDecision({ roles: ['RECEPCION'] }, legacy, '/plataforma/solicitudes'), { view: 'forbidden', replace: true });
});

test('workspace beta is exclusively for a fully authenticated SUPER_ADMIN and has an off switch', () => {
  const root={roles:['SUPER_ADMIN']};
  assert.equal(isSuperAdminHubEnabled(root,true),true);
  assert.equal(isSuperAdminHubEnabled(root,false),false);
  assert.equal(isSuperAdminHubEnabled(root,'false'),false);
  assert.equal(isSuperAdminHubEnabled(root,true,false),false);
  assert.equal(isSuperAdminHubEnabled({...root,mfaEnrollmentRequired:true},true),false);
  for(const role of ['ADMIN_EMPRESA','ADMIN','GERENTE_GENERAL','GERENTE_SEDE','RECEPCION','CAJERO','ENTRENADOR','SOPORTE_PLATAFORMA','CLIENTE']) assert.equal(isSuperAdminHubEnabled({roles:[role]},true),false,role);
});
test('hub destinations reuse existing authorization and never invent permissions',()=>{
  const root={roles:['SUPER_ADMIN']};const before=JSON.stringify(root);
  const modules=superAdminHubModules(root);
  assert.ok(modules.some(item=>item.targetView==='staff'));
  assert.ok(modules.some(item=>item.targetView==='branches'));
  assert.ok(modules.some(item=>item.targetView==='dataImport'));
  assert.equal(new Set(modules.map(item=>item.targetView)).size,modules.length);
  assert.ok(modules.every(item=>canAccessRoute(root,item.targetView)));
  assert.equal(JSON.stringify(root),before);
  assert.deepEqual(superAdminHubModules({roles:['ADMIN_EMPRESA']}),[]);
  assert.ok(!superAdminHubModules({...root,permissions:[]}).some(item=>item.targetView==='staff'));
});
test('stored hub data accepts only known module IDs and bounded recent items',()=>{
  const allowed=superAdminHubModules({roles:['SUPER_ADMIN']}).map(item=>item.id);
  const clean=sanitizeHubPreferences({favorites:[allowed[0],allowed[0],'SUPER_ADMIN','<script>'],recent:[...allowed,...allowed],enabled:false},allowed);
  assert.deepEqual(clean.favorites,[allowed[0]]);assert.equal(clean.enabled,false);
  assert.ok(clean.recent.length<=6);assert.equal(new Set(clean.recent).size,clean.recent.length);
});
test('beta navigation shows the current workspace without granting or mutating destinations',()=>{
  const groups=[{id:'operations',items:[{id:'attendance'},{id:'classes'}]},{id:'sales',items:[{id:'supplements'}]},{id:'platform',items:[{id:'platformRequests'},{id:'platformDashboard'}]}];
  const before=JSON.stringify(groups);
  assert.deepEqual(superAdminWorkspaceNavigation(groups,'platformRequests').flatMap(group=>group.items.map(item=>item.id)),['platformRequests','platformDashboard']);
  assert.deepEqual(superAdminWorkspaceNavigation(groups,'classes').flatMap(group=>group.items.map(item=>item.id)),['classes']);
  assert.deepEqual(superAdminWorkspaceNavigation(groups,'modules'),[]);
  assert.equal(JSON.stringify(groups),before);
});
