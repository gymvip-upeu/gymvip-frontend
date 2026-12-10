import test from 'node:test';
import assert from 'node:assert/strict';
import { getSupplementStockApi, listBranchSupplementStockApi, getStockAlertsApi } from '../src/data/remote/supplementStockApi.js';

const row={supplementId:'supp-1',name:'Proteína QA',currentStock:0,minStock:2,availability:'AGOTADO'};
const message=/No pudimos confirmar las cantidades recibidas/;
async function response(body,action,status=200){
 const original=globalThis.fetch;
 globalThis.fetch=async()=>new Response(JSON.stringify(body),{status});
 try{return await action();}finally{globalThis.fetch=original;}
}
test('stock conserva cero y metadata de una respuesta válida sin coerción',async()=>{
 assert.deepEqual(await response(row,()=>getSupplementStockApi('supp-1','token')),row);
 assert.deepEqual(await response([row],()=>listBranchSupplementStockApi('branch-1','token')),[row]);
});
test('stock distingue listas vacías válidas de respuestas incompletas',async()=>{
 assert.deepEqual(await response([],()=>listBranchSupplementStockApi('branch-1','token')),[]);
 for(const body of [null,{},'unavailable'])await assert.rejects(response(body,()=>listBranchSupplementStockApi('branch-1','token')),message);
});
test('stock rechaza cantidades negativas, fraccionarias, inseguras y texto numérico',async()=>{
 for(const currentStock of [-1,1.5,Number.MAX_SAFE_INTEGER+1,'2',null]){
  await assert.rejects(response([{...row,currentStock}],()=>listBranchSupplementStockApi('branch-1','token')),message);
 }
});
test('stock no interpreta identidad o nombre ausentes como un producto válido',async()=>{
 for(const invalid of [{...row,supplementId:''},{...row,supplementId:null},{...row,name:''},{...row,name:null},null]){
  await assert.rejects(response([invalid],()=>listBranchSupplementStockApi('branch-1','token')),message);
 }
});
test('stock rechaza filas duplicadas en una respuesta de sede',async()=>{
 await assert.rejects(response([row,{...row,currentStock:9}],()=>listBranchSupplementStockApi('branch-1','token')),message);
});
test('stock detalle rechaza otra identidad y cantidades incompletas',async()=>{
 for(const body of [{...row,supplementId:'another-product'},[],{...row,currentStock:undefined}]){
  await assert.rejects(response(body,()=>getSupplementStockApi('supp-1','token')),message);
 }
});
test('stock alertas conserva el mismo contrato de lectura de cantidades',async()=>{
 assert.deepEqual(await response([row],()=>getStockAlertsApi('token')),[row]);
 await assert.rejects(response([{...row,currentStock:-4}],()=>getStockAlertsApi('token')),message);
});
test('stock JSON truncado produce un error recuperable sin exponer el cuerpo',async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=async()=>new Response('{not-json-private-text',{status:200});
 try{await assert.rejects(listBranchSupplementStockApi('branch-1','token'),message);}
 finally{globalThis.fetch=original;}
});
test('stock HTTP rechazado no se convierte en lista vacía ni se reintenta',async()=>{
 const original=globalThis.fetch;let calls=0;
 globalThis.fetch=async()=>{calls++;return new Response(JSON.stringify({message:'Acceso denegado'}),{status:403});};
 try{await assert.rejects(listBranchSupplementStockApi('branch-1','token'),/Acceso denegado/);assert.equal(calls,1);}
 finally{globalThis.fetch=original;}
});
