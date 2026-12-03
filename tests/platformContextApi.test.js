import test from 'node:test';
import assert from 'node:assert/strict';
import { listPlatformCompanyOptions, listPlatformBranchOptions } from '../src/data/remote/platformContextApi.js';
test('context options reuse authorized platform routes and carry cancellation',async()=>{
  const old=globalThis.fetch;const calls=[];const controller=new AbortController();
  globalThis.fetch=async(url,options)=>{calls.push({url,options});return new Response(JSON.stringify(url.includes('/licenses')?[{organizationId:'company-b',organizationName:'Empresa B'},{organizationId:'company-b',organizationName:'Duplicada'}]:[{id:'branch-b',name:'Sede B'}]));};
  try {
    assert.equal((await listPlatformCompanyOptions('session',controller.signal)).length,1);
    assert.equal((await listPlatformBranchOptions('session','company-b',controller.signal))[0].id,'branch-b');
    assert.match(calls[0].url,/\/api\/v1\/platform\/licenses$/);
    assert.match(calls[1].url,/\/api\/v1\/platform\/organizations\/company-b\/branches$/);
    assert.equal(calls[0].options.signal,controller.signal);assert.equal(calls[1].options.signal,controller.signal);
    await assert.rejects(listPlatformBranchOptions('session','',controller.signal),/empresa/i);
  } finally {globalThis.fetch=old;}
});
