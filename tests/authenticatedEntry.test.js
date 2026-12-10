import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveNavigationDecision } from '../src/app/routes/useRouteNavigation.js';
import * as profileSession from '../src/domain/policy/ownProfileSession.js';

test('authenticated login URL enters the role landing instead of an operational 404',()=>{
  const user={id:'admin',roles:['ADMIN_EMPRESA']};
  const plan={entryView:'modules',modules:[{},{}]};
  for(const path of ['/login','/LOGIN/'])assert.deepEqual(resolveNavigationDecision(user,plan,path),{view:'modules',replace:true});
  assert.equal(resolveNavigationDecision(user,plan,'/unknown').view,'notFound');
});

test('authenticated identity hydration keeps the company and branch returned by auth/me',()=>{
  const session={token:'one',user:{id:'admin',roles:['ADMIN_EMPRESA']}};
  const profile={id:'admin',organizationId:'11111111-1111-4111-8111-111111111111',primaryBranchId:null,firstName:'QA'};
  const merged=profileSession.mergeAuthenticatedIdentity?.(session,'one',profile);
  assert.equal(merged?.user.organizationId,profile.organizationId);
  assert.equal(merged?.user.primaryBranchId,null);
  assert.deepEqual(merged?.user.roles,['ADMIN_EMPRESA']);
});

test('late or foreign identity cannot alter the current session scope',()=>{
  const merge=profileSession.mergeAuthenticatedIdentity;
  assert.equal(typeof merge,'function');
  const session={token:'new',user:{id:'one',organizationId:'company-new',roles:['ADMIN_EMPRESA']}};
  assert.equal(merge(session,'old',{id:'one',organizationId:'company-old'}),null);
  assert.equal(merge(session,'new',{id:'other',organizationId:'company-old'}),null);
  assert.equal(merge(session,'new',{organizationId:'company-old'}),null);
});

test('profile editing still cannot inject company scope, roles or credentials',()=>{
  const session={token:'one',user:{id:'admin',roles:['ADMIN_EMPRESA'],organizationId:'current'}};
  const merged=profileSession.mergeOwnProfile(session,'one',{id:'admin',firstName:'QA',organizationId:'foreign',roles:['SUPER_ADMIN'],token:'other'});
  assert.equal(merged.user.organizationId,'current');assert.deepEqual(merged.user.roles,['ADMIN_EMPRESA']);assert.equal(merged.token,'one');
});

test('identity refresh clears a stale branch alias and does not trust malformed scope',()=>{
  const session={token:'one',user:{id:'admin',branchId:'old',primaryBranchId:'old',branchName:'Previous branch',roles:['ADMIN_EMPRESA']}};
  const cleared=profileSession.mergeAuthenticatedIdentity(session,'one',{id:'admin',organizationId:null,primaryBranchId:null,roles:['SUPER_ADMIN']});
  assert.equal(cleared.user.branchId,null);assert.equal(cleared.user.branchName,'');assert.deepEqual(cleared.user.roles,['ADMIN_EMPRESA']);
  assert.equal(profileSession.mergeAuthenticatedIdentity(session,'one',{id:'admin',organizationId:'not-a-company-id'}),null);
});

test('login entry preserves MFA gates and platform authorization',()=>{
  const plan={entryView:'modules',modules:[{},{}]};
  assert.equal(resolveNavigationDecision({roles:['SUPER_ADMIN'],mfaEnrollmentRequired:true},plan,'/login').replace,false);
  assert.equal(resolveNavigationDecision({roles:['RECEPCION']},plan,'/plataforma').view,'forbidden');
});
