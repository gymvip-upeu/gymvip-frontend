import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { build } from 'vite';
import { chromium } from 'playwright';

const root=resolve('.'),out=resolve('node_modules/.cache/gymvip-qa/corporate');
assert.ok(out.startsWith(resolve('node_modules/.cache')+sep));
await mkdir(out,{recursive:true});
await build({configFile:false,envDir:false,logLevel:'warn',define:{'process.env.NODE_ENV':'"production"'},build:{emptyOutDir:false,outDir:resolve(out,'bundle'),
  rollupOptions:{onwarn(warning,warn){if(warning.code!=='MODULE_LEVEL_DIRECTIVE')warn(warning);}},
  lib:{entry:resolve('scripts/fixtures/CorporateMembershipHarness.jsx'),name:'CorporateQA',formats:['iife'],fileName:()=> 'harness.js'},sourcemap:false}});
const js=await readFile(resolve(out,'bundle/harness.js'));
const server=createServer((request,response)=>{
  if(request.url?.split('?')[0]==='/harness.js'){response.writeHead(200,{'Content-Type':'text/javascript'});response.end(js);}
  else {response.writeHead(200,{'Content-Type':'text/html'});response.end('<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QA corporativo</title><div id="root"></div><script src="/harness.js"></script></html>');}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
const results=[];
try{
  for(const width of [390,1440])for(const scenario of ['normal','unknown','pending','readonly','context']){
    const context=await browser.newContext({viewport:{width,height:1000},reducedMotion:'reduce'});
    const page=await context.newPage();page.setDefaultTimeout(15000);const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort('blockedbyclient'));
    try{
      await page.goto(base+'/?case='+scenario);
      const panel=page.getByRole('region',{name:'Contrato corporativo',exact:true});
      await panel.getByLabel('Período corporativo').waitFor();
      if(['normal','unknown','pending'].includes(scenario)){
        await panel.getByLabel('RUC del patrocinador').fill('20138122256');
        await panel.getByLabel('Nombre del patrocinador').fill('Patrocinador QA');
        await panel.getByRole('button',{name:'Revisar contrato',exact:true}).click();
        let dialog=page.getByRole('dialog',{name:'Confirmar contrato corporativo',exact:true});
        await dialog.waitFor();assert.equal(await page.evaluate(()=>window.corporateQA.writes.length),0);
        await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();await dialog.waitFor({state:'hidden'});
        assert.equal(await page.evaluate(()=>window.corporateQA.writes.length),0);
        await panel.getByRole('button',{name:'Revisar contrato',exact:true}).click();
        await dialog.getByRole('button',{name:'Confirmar cambio',exact:true}).click();
        if(scenario!=='normal'){
          await page.getByText('El resultado no está confirmado.',{exact:false}).waitFor();
          await panel.getByRole('button',{name:'Actualizar contrato',exact:true}).click();
          if(scenario==='pending')await panel.getByRole('button',{name:'Recuperar mismo intento',exact:true}).click();
        }
        await panel.getByText('COR-123456789A · Patrocinador QA',{exact:true}).waitFor();
        const calls=await page.evaluate(()=>window.corporateQA.writes);
        assert.equal(calls.length,scenario==='pending'?2:1);
        if(scenario==='pending')assert.deepEqual(calls[0].payload,calls[1].payload);
      }
      if(scenario==='normal'||scenario==='context'){
        await panel.getByLabel('Persona a nominar').click();
        await page.getByRole('option',{name:'Pagador de esta membresía',exact:true}).click();
        const review=panel.getByRole('button',{name:'Revisar nominación',exact:true});assert.ok(await review.isDisabled());
        await panel.getByRole('checkbox').check();await review.click();
        const dialog=page.getByRole('dialog',{name:'Confirmar nominación corporativa',exact:true});await dialog.waitFor();
        await page.screenshot({path:resolve(out,`${scenario}-${width}-dialog.png`),fullPage:true});
        await dialog.getByRole('button',{name:'Confirmar cambio',exact:true}).click();
        if(scenario==='context'){
          await page.waitForFunction(()=>Boolean(window.corporateQA.release));
          await page.evaluate(()=>window.switchCorporateCompany());
          await panel.getByText('COR-123456789A · Patrocinador B',{exact:true}).waitFor();
          await page.evaluate(()=>window.corporateQA.release());
          await page.waitForTimeout(300);
          assert.equal(await panel.getByText('Pagador QA',{exact:true}).count(),0);
          assert.ok(await panel.getByLabel('Persona a nominar').isEnabled());
        }else{
          await panel.getByText('Pagador QA',{exact:true}).waitFor();
          await page.evaluate(()=>window.corporateQA.failRead=true);
          await panel.getByRole('button',{name:'Actualizar contrato',exact:true}).click();
          await panel.getByText('Consulta QA fallida.',{exact:false}).waitFor();
          assert.ok(await panel.getByText('Pagador QA',{exact:true}).isVisible());
          const withdraw=panel.getByRole('button',{name:'Retirar nominación',exact:true});
          await withdraw.and(page.locator(':disabled')).waitFor({state:'visible'});
          assert.ok(await withdraw.isDisabled());
          assert.equal(await page.evaluate(()=>window.corporateQA.writes.filter(row=>row.kind==='REVOKE').length),0);
          await page.evaluate(()=>window.corporateQA.failRead=false);
          await panel.getByRole('button',{name:'Actualizar contrato',exact:true}).click();
          await panel.getByRole('button',{name:'Retirar nominación',exact:true}).click();
          const removal=page.getByRole('dialog',{name:'Retirar nominación corporativa',exact:true});await removal.waitFor();
          await removal.getByRole('button',{name:'Cancelar',exact:true}).click();await removal.waitFor({state:'hidden'});
          assert.equal(await page.evaluate(()=>window.corporateQA.writes.filter(row=>row.kind==='REVOKE').length),0);
          await panel.getByRole('button',{name:'Retirar nominación',exact:true}).click();await removal.getByRole('button',{name:'Confirmar cambio',exact:true}).click();
          await panel.getByText('SOC-QA · Baja registrada',{exact:true}).waitFor();
          await page.evaluate(()=>window.corporateQA.readOnly=true);
          await panel.getByRole('button',{name:'Actualizar contrato',exact:true}).click();
          await panel.getByText('Consulta del contrato.',{exact:false}).waitFor();
          assert.equal(await panel.getByLabel('Persona a nominar').count(),0);
        }
      }
      if(scenario==='readonly'){
        await panel.getByText('COR-123456789A · Patrocinador QA',{exact:true}).waitFor();
        assert.equal(await panel.getByRole('button',{name:'Revisar contrato',exact:true}).count(),0);
        assert.equal(await panel.getByLabel('Persona a nominar').count(),0);
      }
      await page.waitForTimeout(300);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
      assert.deepEqual(errors,[]);
      await page.screenshot({path:resolve(out,`${scenario}-${width}.png`),fullPage:true});
      results.push({scenario,width,result:'APROBADO'});
    }catch(failure){
      await writeFile(resolve(out,`${scenario}-${width}-failure.json`),JSON.stringify({message:failure.message,errors,html:await page.content()},null,2));
      await page.screenshot({path:resolve(out,`${scenario}-${width}-failure.png`),fullPage:true});
      console.error(JSON.stringify({scenario,width,errors}));throw failure;
    }finally{await context.close();}
  }
  await writeFile(resolve(out,'results.json'),JSON.stringify({cases:results.length,results},null,2));
  console.log(JSON.stringify({cases:results.length,result:'APROBADO',externalEffects:false}));
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
