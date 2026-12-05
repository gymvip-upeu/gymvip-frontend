import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeOwnProfile } from '../src/domain/policy/ownProfileSession.js';
test('profile refresh never changes a different session or role',()=>{
 const session={token:'a',user:{id:'one',roles:['CLIENTE'],email:'one@test.pe'}};
 assert.equal(mergeOwnProfile(session,'b',{avatarUrl:'/avatar'}),null);
 assert.equal(mergeOwnProfile(session,'a',{id:'two',firstName:'Other'}),null);
 const updated=mergeOwnProfile(session,'a',{id:'one',firstName:'Ana',avatarUrl:'/avatar',roles:['SUPER_ADMIN'],email:'injected@test.pe'});
 assert.equal(updated.user.firstName,'Ana');assert.deepEqual(updated.user.roles,['CLIENTE']);assert.equal(updated.user.email,'one@test.pe');
});
