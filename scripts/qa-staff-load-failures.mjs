import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { chromium } from 'playwright';

// UI regression only: synthetic sessions and intercepted HTTP. Not Azure/JWT acceptance.
const output=resolve('node_modules/.cache/gymvip-qa/staff-load-failures');
await mkdir(output,{recursive:true});
const results=[];
await writeFile(resolve(output,'results.json'),JSON.stringify({status:'RUNNING',cases:results}));
let server,browser;
try {
  let base=process.env.QA_BASE_URL;
  if(!base){
    server=await createServer({configFile:false,envDir:false,plugins:[react()],logLevel:'error',
      define:{'import.meta.env.VITE_API_BASE_URL':'""'},server:{host:'127.0.0.1',port:0}});
    await server.listen();base='http://127.0.0.1:'+server.httpServer.address().port;
  }
  assert.ok(new URL(base).protocol==='http:'&&['127.0.0.1','localhost'].includes(new URL(base).hostname));
  assert.equal(new URL(base).origin,base);assert.equal(new URL(base).username,'');
  browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
  for(const width of [390,1440])for(const scenario of ['denied','unavailable','audit-unavailable','action-denied','both-unavailable']){
    const context=await browser.newContext({viewport:{width,height:1050},reducedMotion:'reduce'});
    const page=await context.newPage();page.setDefaultTimeout(30000);
    const user={id:'operator',email:'operator@example.test',roles:['ADMIN_EMPRESA'],organizationId:'11111111-1111-4111-8111-111111111111',mfaEnabled:false};
    const worker={id:'worker',email:'worker@example.test',roles:['RECEPCION'],status:'ACTIVO'};
    let recovered=false,mutations=0;
    const faults=[];page.on('pageerror',()=>faults.push('pageerror'));
    await context.addInitScript(user=>localStorage.setItem('gymvip_session',JSON.stringify({token:'synthetic-load-failure-session',lastActivity:Date.now(),user})),user);
    await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.fallback():route.abort());
    await context.route('**/api/v1/**',route=>{
      const path=new URL(route.request().url()).pathname;
      if(path.endsWith('/auth/me'))return route.fulfill({json:user});
      if(path.endsWith('/preferences'))return route.fulfill({json:{}});
      if(path.endsWith('/accounts')&&!recovered&&['denied','unavailable','both-unavailable'].includes(scenario))return route.fulfill({status:scenario==='denied'?403:503,json:{message:'Consulta de personal no disponible'}});
      if(path.endsWith('/accounts/worker/status')&&route.request().method()==='PATCH'){mutations++;return route.fulfill({status:403,json:{message:'Cambio no permitido'}});}
      if(path.endsWith('/accounts'))return route.fulfill({json:scenario==='unavailable'?[]:[worker]});
      if(path.includes('/audit')&&['audit-unavailable','both-unavailable'].includes(scenario)&&!recovered)return route.fulfill({status:503,json:{message:'Historial no disponible'}});
      return route.fulfill({json:[]});
    });
    try {
      await page.goto(base+'/personal',{waitUntil:'domcontentloaded',timeout:60000});
      const privacy=page.getByRole('button',{name:'Rechazar opcionales',exact:true});
      if(await privacy.count())await privacy.click();
      if(scenario==='action-denied'){
        const row=page.getByRole('row').filter({hasText:worker.email});await row.waitFor({state:'visible'});
        await row.getByRole('button',{name:'Inactivar',exact:true}).click();
        await page.getByRole('dialog').getByRole('button',{name:'Inactivar Cuenta',exact:true}).click();
        await page.getByText('Cambio no permitido',{exact:true}).waitFor({state:'visible'});
        assert.equal(mutations,1);assert.equal(await row.count(),1);
        assert.equal(await page.getByRole('tab',{name:/Nómina de Personal \(no disponible\)/}).count(),0,'An action failure must not invalidate the loaded directory');
        await page.getByRole('button',{name:'Cerrar notificación',exact:true}).click();
        assert.equal(await row.count(),1);
      }else if(['audit-unavailable','both-unavailable'].includes(scenario)){
        if(scenario==='audit-unavailable')await page.getByRole('row').filter({hasText:worker.email}).waitFor({state:'visible'});
        else{
          await page.getByRole('tab',{name:/Nómina de Personal \(no disponible\)/}).waitFor({state:'visible'});
          assert.equal(await page.getByText('Sin resultados',{exact:true}).count(),0);
        }
        await page.getByRole('tab',{name:/Historial de Cambios/}).click();
        assert.equal(await page.getByText('Sin eventos recientes',{exact:true}).count(),0,'A failed audit query is not an empty history');
        await page.getByText('Historial no disponible',{exact:true}).waitFor({state:'visible'});
        recovered=true;
        await page.getByRole('button',{name:'Reintentar historial',exact:true}).click();
        await page.getByText('Sin eventos recientes',{exact:true}).waitFor({state:'visible'});
        await page.getByRole('tab',{name:/Nómina de Personal/}).click();
        await page.getByRole('row').filter({hasText:worker.email}).waitFor({state:'visible'});
      }else{
        await page.getByRole('tab',{name:/Nómina de Personal \(no disponible\)/}).waitFor({state:'visible'});
        assert.equal(await page.getByText('Sin resultados',{exact:true}).count(),0,'A denied or failed staff query is not an empty directory');
        const retry=page.getByRole('button',{name:'Reintentar nómina',exact:true});
        await retry.waitFor({state:'visible'});
        await retry.scrollIntoViewIfNeeded();
        await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))));
        assert.ok(await retry.evaluate(el=>{const b=el.getBoundingClientRect();return b.x>=0&&b.y>=0&&b.right<=innerWidth&&b.bottom<=innerHeight;}),'Retry must remain accessible at the tested width');
        await page.screenshot({path:resolve(output,scenario+'-'+width+'.png'),fullPage:true});
        recovered=true;await retry.click();
        if(scenario==='unavailable')await page.getByText('Sin resultados',{exact:true}).waitFor({state:'visible'});
        else await page.getByRole('row').filter({hasText:worker.email}).waitFor({state:'visible'});
        assert.equal(await page.getByRole('tab',{name:/Nómina de Personal \(no disponible\)/}).count(),0);
      }
      assert.equal(faults.length,0);
      results.push({scenario,width,status:'PASS'});
    } finally {await context.close();}
  }
  await writeFile(resolve(output,'results.json'),JSON.stringify({status:'PASS',cases:results},null,2));
  console.log(JSON.stringify({status:'PASS',cases:results.length,mode:'synthetic-http-ui'}));
}catch(error){
  await writeFile(resolve(output,'results.json'),JSON.stringify({status:'FAIL',cases:results,reason:error.message},null,2));
  throw error;
}finally{await browser?.close();await server?.close();}
