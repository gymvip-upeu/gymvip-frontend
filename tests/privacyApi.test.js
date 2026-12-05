import test from 'node:test';
import assert from 'node:assert/strict';
import {listPrivacyRequests,reviewPrivacyRequest} from '../src/data/remote/privacyApi.js';
import {getTerminalChallengeApi} from '../src/data/remote/attendanceApi.js';
test('bandeja ARCO envía credencial, filtro, página y cancelación al contrato real',async()=>{
 const original=globalThis.fetch;let captured;
 globalThis.fetch=async(url,options)=>{captured={url,options};return new Response('[]',{status:200});};
 try{const abort=new AbortController();await listPrivacyRequests('session-token',{status:'RECEIVED',page:2,signal:abort.signal});assert.match(captured.url,/platform\/privacy-requests/);assert.match(captured.url,/page=2/);assert.match(captured.url,/status=RECEIVED/);assert.equal(captured.options.signal,abort.signal);assert.equal(captured.options.headers.Authorization,'Bearer session-token');}finally{globalThis.fetch=original;}
});
test('revisión conserva versión y referencias, y un conflicto se muestra recuperable',async()=>{
 const original=globalThis.fetch;let captured;
 const body={version:3,status:'ANSWERED',verificationReference:'case-verification',responseReference:'sent-response'};
 globalThis.fetch=async(url,options)=>{captured={url,options};return new Response(null,{status:204});};
 try{await reviewPrivacyRequest('session-token','case-1',body);assert.equal(captured.options.method,'PATCH');assert.deepEqual(JSON.parse(captured.options.body),body);globalThis.fetch=async()=>new Response('{}',{status:409});await assert.rejects(reviewPrivacyRequest('session-token','case-1',body),/Actualiza|actualiza/);}finally{globalThis.fetch=original;}
});
test('rotación QR propaga signal para impedir respuestas de una terminal cerrada',async()=>{
 const original=globalThis.fetch;const abort=new AbortController();let signal;
 globalThis.fetch=async(_url,options)=>{signal=options.signal;return new Response('{}',{status:200});};
 try{await getTerminalChallengeApi('terminal-1','session-token',abort.signal);assert.equal(signal,abort.signal);}finally{globalThis.fetch=original;}
});
