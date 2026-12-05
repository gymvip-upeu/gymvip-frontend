import test from 'node:test';
import assert from 'node:assert/strict';
import { initialCompanyVerification, matchingAutomaticCheck, verificationPayload, canApproveCompanyRequest, companyRequestReceivedDay } from '../src/domain/policy/companyRequestReview.js';
const now=Date.parse('2026-12-02T17:00:00Z');
const row={ruc:'20123456789',businessName:'Empresa declarada',fiscalStatus:'OBSERVADO',fiscalCondition:'OBSERVADO'};
const values={fiscalStatus:'ACTIVO',fiscalCondition:'HABIDO',verifiedBusinessName:'Empresa verificada',representativeEvidence:'Expediente representante',contactConfirmed:false};
const found={code:'FOUND',source:'APIPERUDEV',ruc:row.ruc,businessName:values.verifiedBusinessName,fiscalStatus:'ACTIVO',fiscalCondition:'HABIDO',checkedAt:'2026-12-02T16:00:00Z'};
test('unreviewed rows do not turn default fiscal values into observed or verified facts',()=>{
  const initial=initialCompanyVerification(row);assert.equal(initial.fiscalStatus,'');assert.equal(initial.fiscalCondition,'');assert.equal(initial.contactConfirmed,false);
  assert.equal(canApproveCompanyRequest({...row,...values}),false);
});
test('only a matching recent automatic FOUND can omit manual evidence',()=>{
  assert.equal(matchingAutomaticCheck([found],row.ruc,values,now),found);
  for(const invalid of [{...found,source:'SUNAT_MANUAL'},{...found,code:'PROVIDER_UNAVAILABLE'},{...found,ruc:'20999999999'},{...found,checkedAt:'2026-11-30T16:00:00Z'},{...found,businessName:'Otra empresa'}]) assert.equal(matchingAutomaticCheck([invalid],row.ruc,values,now),null);
  const payload=verificationPayload(values,{ruc:row.ruc,checks:[found],now});
  assert.equal(payload.contactConfirmed,false);assert.equal(payload.fiscalSource,undefined);
});
test('manual evidence has an explicitly supplied source date and safe reference',()=>{
  assert.throws(()=>verificationPayload(values,{ruc:row.ruc,checks:[],now}),/manual/i);
  const manual={source:'SUNAT_MANUAL',checkedAt:'2026-12-02T15:00:00Z',reference:'Expediente-SUNAT-2026-12-02'};
  const payload=verificationPayload(values,{ruc:row.ruc,checks:[],manual,now});
  assert.equal(payload.fiscalSource,'SUNAT_MANUAL');assert.equal(payload.fiscalCheckedAt,manual.checkedAt);assert.equal(payload.fiscalEvidenceReference,manual.reference);
  for(const bad of [{...manual,checkedAt:''},{...manual,checkedAt:'2026-12-03T15:00:00Z'},{...manual,checkedAt:'2026-11-29T15:00:00Z'},{...manual,reference:'https://example.test/?token=secret'}]) assert.throws(()=>verificationPayload(values,{ruc:row.ruc,checks:[],manual:bad,now}));
});
test('received date filters use the same Lima calendar as displayed dates',()=>{
  assert.equal(companyRequestReceivedDay('2026-12-02T02:00:00Z'),'2026-12-01');
  assert.equal(companyRequestReceivedDay('2026-12-02T17:00:00Z'),'2026-12-02');
  assert.equal(companyRequestReceivedDay(null),'');
});
test('observed provider states match their registered canonical observation',()=>{
  const observed={...found,fiscalStatus:'INACTIVO',fiscalCondition:'NO_HABIDO'};
  assert.equal(matchingAutomaticCheck([observed],row.ruc,{...values,fiscalStatus:'OBSERVADO',fiscalCondition:'OBSERVADO'},now),observed);
});
