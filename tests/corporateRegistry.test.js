import test from 'node:test';
import assert from 'node:assert/strict';
import { corporateCreatePayload, corporateNominationPayload, readCorporateSummary } from '../src/domain/model/corporateMembership.js';
import { createCorporateMembershipUseCases } from '../src/domain/usecase/corporateMembershipUseCases.js';
const client='11111111-1111-4111-8111-111111111111',period='22222222-2222-4222-8222-222222222222';
const organizationId='33333333-3333-4333-8333-333333333333',branchId='44444444-4444-4444-8444-444444444444';
const request='55555555-5555-4555-8555-555555555555',employee='66666666-6666-4666-8666-666666666666';
const scope={organizationId,branchId};
const contract={membershipId:client,requestId:request,code:'COR-123456789A',organizationId,branchId,sponsorRuc:'20138122256',sponsorName:'Patrocinador QA',revision:1};
const snapshot=(changes={})=>({clientId:client,periodId:period,asOfDate:'2026-12-09',maxMembers:1,paid:true,cancelled:false,canConfigure:false,canManage:true,contract:{...contract},nominees:[],...changes});
test('corporate registration validates tax checksum and keeps one request identity',()=>{
  assert.deepEqual(corporateCreatePayload({sponsorRuc:'20138122256',sponsorName:' Patrocinador QA '},request),{requestId:request,sponsorRuc:'20138122256',sponsorName:'Patrocinador QA'});
  assert.throws(()=>corporateCreatePayload({sponsorRuc:'11111111111',sponsorName:'QA'},request));
  assert.throws(()=>corporateCreatePayload({sponsorRuc:'20138122256',sponsorName:' '},request));
});
test('corporate roster parsing checks identity, scope and distinct nominated people',()=>{
  assert.equal(readCorporateSummary(snapshot(),client,period,scope).contract.code,contract.code);
  assert.throws(()=>readCorporateSummary(snapshot({clientId:employee}),client,period,scope));
  assert.throws(()=>readCorporateSummary(snapshot({contract:{...contract,branchId:employee}}),client,period,scope));
  const person={clientId:employee,name:'Socio QA',code:'SOC-01',active:true};
  assert.throws(()=>readCorporateSummary(snapshot({nominees:[person,person]}),client,period,scope));
  assert.throws(()=>readCorporateSummary(snapshot({contract:null,canManage:true}),client,period,scope));
});
test('nominations count revoked historical people and permit financial payer nomination',()=>{
  assert.equal(corporateNominationPayload(snapshot(),client,true).beneficiaryClientId,client);
  assert.throws(()=>corporateNominationPayload(snapshot(),employee,false));
  assert.throws(()=>corporateNominationPayload(snapshot({nominees:[{clientId:client,name:'Pagador',code:null,active:false}]}),employee,true));
  assert.equal(corporateNominationPayload(snapshot({nominees:[{clientId:employee,name:'Socio',code:null,active:false}]}),employee,true).expectedRevision,1);
});
test('revoked capabilities prevent both contract creation and roster writes before HTTP',async()=>{
  let called=0;
  const service=createCorporateMembershipUseCases({read(){},create(){called++;},nominate(){called++;},revoke(){called++;}});
  await assert.rejects(()=>service.create(client,period,organizationId,branchId,snapshot({contract:null,canConfigure:false,canManage:false}),{sponsorRuc:'20138122256',sponsorName:'QA'},request,'token'));
  await assert.rejects(()=>service.nominate(client,period,organizationId,branchId,snapshot({canManage:false}),employee,true,'token'));
  assert.equal(called,0);
});
test('a successful HTTP response without the requested nomination remains uncertain',async()=>{
  const service=createCorporateMembershipUseCases({read(){},create(){},revoke(){},async nominate(){return snapshot({contract:{...contract,revision:2}});}});
  await assert.rejects(()=>service.nominate(client,period,organizationId,branchId,snapshot(),employee,true,'token'),error=>error.uncertain===true);
});
test('creation recovery keeps the same UUID and validates persisted fiscal values',async()=>{
  const calls=[];
  const service=createCorporateMembershipUseCases({read(){},nominate(){},revoke(){},async create(...args){calls.push(args);return snapshot();}});
  const state=snapshot({contract:null,canConfigure:true,canManage:false});
  for(let attempt=0;attempt<2;attempt++)await service.create(client,period,organizationId,branchId,state,{sponsorRuc:contract.sponsorRuc,sponsorName:contract.sponsorName},request,'token');
  assert.equal(calls[0][3].requestId,request);assert.deepEqual(calls[0],calls[1]);
});
