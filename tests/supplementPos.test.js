import test from 'node:test';
import assert from 'node:assert/strict';
import { createSupplementPosCommand, isUncertainPosFailure, supplementPosStorageKey, restoreSupplementPosCommand } from '../src/domain/usecase/supplementOrderUseCases.js';
import { createPosOrderApi } from '../src/data/remote/supplementOrderApi.js';
import { createUiPreferencesRepository } from '../src/data/local/uiPreferencesRepository.js';
import { createUiPreferencesUseCases } from '../src/domain/usecase/uiPreferencesUseCases.js';
const { URL, Response } = globalThis;

const scope = { organizationId: 'company-1', branchId: 'branch-1' };
const draft = { clientId: 'client-1', items: [{ supplementId: 'product-1', quantity: 2, pricePen: 1 }], customerNotes: '  Prueba  ', totalPen: 1 };
test('POS command freezes its scope and payload and excludes client prices', () => {
  const command = createSupplementPosCommand(scope, draft, 'request-1');
  assert.deepEqual(command, { scope, payload: { requestId: 'request-1', clientId: 'client-1', items: [{ supplementId: 'product-1', quantity: 2 }], customerNotes: 'Prueba' } });
  assert.ok(Object.isFrozen(command.payload.items[0]));
  assert.ok(Object.isFrozen(command.scope));
  assert.throws(() => { command.payload.items[0].quantity = 3; }, TypeError);
});
test('POS command needs selected branch, member and bounded unique items', () => {
  for (const [selected, sale] of [[{},draft], [scope,{...draft,clientId:''}], [scope,{...draft,items:[]}], [scope,{...draft,items:[{supplementId:'p',quantity:21}]}], [scope,{...draft,items:[{supplementId:'p',quantity:1},{supplementId:'p',quantity:2}]}]]) {
    assert.throws(() => createSupplementPosCommand(selected, sale, 'request-1'));
  }
});
test('reload restores the identical immutable command from its account, workspace and backend key', () => {
  const data=new Map();
  const tab={getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
  const preferences=()=>createUiPreferencesUseCases(createUiPreferencesRepository(()=>tab,()=>tab));
  const key=supplementPosStorageKey('account-1',scope,'https://api.example.test');
  const original=createSupplementPosCommand(scope,draft,'request-1');
  preferences().savePendingSale(key,{command:original});
  const restored=restoreSupplementPosCommand(preferences().readPendingSale(key)?.command,scope);
  assert.deepEqual(restored,original);
  assert.ok(Object.isFrozen(restored.payload));
  assert.notEqual(key,supplementPosStorageKey('account-2',scope,'https://api.example.test'));
  assert.notEqual(key,supplementPosStorageKey('account-1',{...scope,branchId:'branch-2'},'https://api.example.test'));
  assert.notEqual(key,supplementPosStorageKey('account-1',scope,'https://other-api.example.test'));
  assert.throws(()=>restoreSupplementPosCommand(original,{...scope,organizationId:'company-2'}));
  assert.throws(()=>supplementPosStorageKey('',scope,'https://api.example.test'));
  assert.match(supplementPosStorageKey('account-1',scope,''),/same-origin/);
  assert.throws(()=>supplementPosStorageKey('account-1',scope,undefined));
  preferences().removeTabSetting(key);
  assert.equal(preferences().readPendingSale(key),null);
});
test('network and ambiguous server results keep a frozen retry; explicit rejections allow correction', () => {
  assert.equal(isUncertainPosFailure(new TypeError('fetch')), true);
  for (const status of [408,500,502,503]) assert.equal(isUncertainPosFailure({status}), true);
  for (const status of [400,401,403,404,409,422,429]) assert.equal(isUncertainPosFailure({status}), false);
});
test('POS API sends explicit scope and identical request on a manual retry', async () => {
  const previous = globalThis.fetch;
  const calls = [];
  const command = createSupplementPosCommand(scope,draft,'request-1');
  globalThis.fetch = async (url, options) => {
    calls.push({url:new URL(url,'http://localhost'),options});
    return new Response(JSON.stringify({id:'order-1',clientId:'client-1',paymentMethod:'EFECTIVO_MOSTRADOR',paymentEnvironment:'SANDBOX',paymentStatus:'PENDIENTE',orderStatus:'PENDIENTE_PAGO',totalPen:28,items:[]}),{status:201});
  };
  try {
    for(let i=0;i<2;i++)assert.equal((await createPosOrderApi(command.payload,command.scope,'session-1')).id,'order-1');
    assert.deepEqual(calls.map(c=>c.options.body),[JSON.stringify(command.payload),JSON.stringify(command.payload)]);
    for(const {url,options} of calls){
      assert.equal(url.pathname,'/api/v1/admin/orders/pos');
      assert.equal(url.searchParams.get('organizationId'),'company-1');
      assert.equal(url.searchParams.get('branchId'),'branch-1');
      assert.equal(options.headers.Authorization,'Bearer session-1');
    }
  } finally {globalThis.fetch=previous;}
});
test('POS incomplete success remains uncertain and failed scope is never presented as a sale', async () => {
  const previous=globalThis.fetch;
  const command=createSupplementPosCommand(scope,draft,'request-1');
  try{
    globalThis.fetch=async()=>new Response('{}',{status:201});
    await assert.rejects(createPosOrderApi(command.payload,command.scope,'session-1'),error=>isUncertainPosFailure(error));
    globalThis.fetch=async()=>new Response(JSON.stringify({message:'Socio fuera de sede'}),{status:404});
    await assert.rejects(createPosOrderApi(command.payload,command.scope,'session-1'),error=>error.status===404&&!isUncertainPosFailure(error));
  }finally{globalThis.fetch=previous;}
});
