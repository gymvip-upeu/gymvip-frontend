import test from 'node:test';
import assert from 'node:assert/strict';
import { setOperationalRequestScope, scopeOperationalRequest, assertOperationalRequestCurrent } from '../src/data/session/operationalRequestScope.js';
test('delegated recovery binds selected company and invalidates late responses',()=>{
 const clear=setOperationalRequestScope('session-a',{organizationId:'org-a',branchId:'branch-a'});
 const request=scopeOperationalRequest('/api/v1/security/members/member-id/recovery','session-a');
 assert.match(request.endpoint,/organizationId=org-a/);
 clear();
 assert.throws(()=>assertOperationalRequestCurrent(request),{name:'AbortError'});
});
