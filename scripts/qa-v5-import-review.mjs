import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// Real MUI component with synthetic preview boundary; no production account, backend writes or provider requests.
const evidence = resolve('../documentos/GYM-VIP-V5/IMPORTACION/qa-ui');
await mkdir(evidence, { recursive: true });
const source = `
import React,{useState} from 'react';import {createRoot} from 'react-dom/client';
import {ThemeProvider,createTheme,CssBaseline} from '@mui/material';
import {ImportReview} from './src/presentation/pages/settings/DataImportReview.jsx';
import {updateImportDecision,toggleImportExclusion} from './src/domain/policy/importCorrections.js';
const members=Array.from({length:1140},(_,i)=>({rowNumber:i+2,status:'ERROR',issues:['País desconocido; revisar el código ISO.'],diagnostics:[{field:'pais',code:'INVALID_COUNTRY_CODE',message:'País no reconocido',dependencyType:'NONE'}],data:{empresa_codigo:i<300?'vip-center-fit':'empresa-qa-'+(i%6),sede_codigo:'sede-central',nombres:'Persona sintética '+i,pais:'Perú',numero_documento:String(i).padStart(8,'0')}}));
const waiting=Array.from({length:150},(_,i)=>({rowNumber:i+2,status:'PENDING_APPROVAL',issues:['Espera aprobación empresarial.'],diagnostics:[{field:'empresa_codigo',code:'COMPANY_APPROVAL_REQUIRED',message:'Espera aprobación empresarial.',dependencyType:'COMPANY_APPROVAL'}],data:{empresa_codigo:'empresa-qa-'+(i%6),nombre:'Registro sintético'}}));
const preview={totalRecords:1290,sheetSummaries:[{sheetName:'MIEMBROS',totalRows:1140},{sheetName:'EMPRESAS',totalRows:150}],sampleRowsBySheet:{MIEMBROS:members,EMPRESAS:waiting},batches:[{companyCode:'empresa-qa-0',status:'PENDING_APPROVAL',totalRows:150,pendingRows:150}]};
function Harness(){const[decisions,setDecisions]=useState([]);return <><output style={{display:'none'}} data-testid="decisions">{JSON.stringify(decisions)}</output><ImportReview preview={preview} decisions={decisions} busy={false} onToggle={(s,n)=>setDecisions(c=>toggleImportExclusion(c,s,n))} onCorrect={changes=>setDecisions(c=>changes.reduce((all,r)=>updateImportDecision(all,r.sheetName,r.rowNumber,r.fieldOverrides),c))}/></>}
createRoot(document.getElementById('root')).render(<ThemeProvider theme={createTheme({palette:{mode:'dark',primary:{main:'#d4af37'}}})}><CssBaseline/><Harness/></ThemeProvider>);
`;
const bundle = await build({ stdin: { contents: source, loader: 'jsx', resolveDir: process.cwd(), sourcefile: 'qa-import-review.jsx' }, bundle: true, write: false, platform: 'browser', define: { 'process.env.NODE_ENV': '"production"' } });
const server = createServer((request,response) => {
  response.setHeader('Content-Type',request.url==='/app.js'?'application/javascript':'text/html');
  response.end(request.url==='/app.js'?bundle.outputFiles[0].text:'<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script src="/app.js"></script></body></html>');
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const browser = await chromium.launch({ headless:true, ...(process.env.QA_BROWSER_EXECUTABLE?{executablePath:process.env.QA_BROWSER_EXECUTABLE}:{}) });
const results=[];
try {
  for(const width of [1440,390]) {
    const context=await browser.newContext({viewport:{width,height:940},reducedMotion:'reduce',acceptDownloads:true});
    const page=await context.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.getByRole('heading',{name:'Revisa los datos validados'}).waitFor();
    await page.getByRole('button',{name:'COMPANY_APPROVAL_REQUIRED · 150',exact:true}).click();
    assert.match(await page.getByRole('combobox',{name:'Hoja',exact:true}).textContent(),/EMPRESAS/,'Issue group opens an affected sheet');
    await page.getByRole('combobox',{name:'Código de incidencia',exact:true}).click();
    await page.getByRole('option',{name:'Todas las incidencias',exact:true}).click();
    await page.getByRole('combobox',{name:'Hoja',exact:true}).click();
    await page.getByRole('option',{name:'MIEMBROS · 1140 filas',exact:true}).click();
    // The proposal is inspectable and cancelable before it changes any row.
    await page.getByRole('button',{name:'Proponer Perú → PE · 1140'}).click();
    await page.getByRole('dialog').waitFor();
    await page.getByRole('button',{name:'Cancelar',exact:true}).click();
    await page.getByRole('dialog').waitFor({state:'hidden'});
    assert.equal(await page.getByTestId('decisions').textContent(),'[]');
    await page.getByRole('button',{name:'Editar fila 2',exact:true}).click();
    await page.getByRole('dialog').getByLabel('pais',{exact:true}).fill('PE');
    await page.getByRole('button',{name:'Aplicar propuesta',exact:true}).click();
    await page.getByRole('dialog').waitFor({state:'hidden'});
    if(width<600) await page.getByRole('button',{name:'Excluir fila 2',exact:true}).click();
    else await page.getByRole('checkbox',{name:'Incluir fila 2 de MIEMBROS',exact:true}).uncheck();
    assert.equal(JSON.parse(await page.getByTestId('decisions').textContent())[0].action,'EXCLUDE');
    if(width<600) await page.getByRole('button',{name:'Restaurar fila 2',exact:true}).click();
    else await page.getByRole('checkbox',{name:'Incluir fila 2 de MIEMBROS',exact:true}).check();
    let choices=JSON.parse(await page.getByTestId('decisions').textContent());
    assert.equal(choices[0].action,'CORRECT');assert.equal(choices[0].fieldOverrides.pais,'PE');
    if(width<600) await page.getByRole('button',{name:'Seleccionar todas las filas filtradas',exact:true}).click();
    else await page.getByRole('checkbox',{name:'Seleccionar todas las filas filtradas'}).check();
    await page.getByRole('button',{name:'Corregir selección · 1140'}).click();
    const dialog=page.getByRole('dialog');await dialog.getByLabel('Campo a corregir').click();
    await page.getByRole('option',{name:'pais',exact:true}).click();
    await dialog.getByLabel('Nuevo valor propuesto').fill('PE');
    await page.screenshot({path:resolve(evidence,'propuesta-'+width+'.png'),fullPage:true});
    await page.getByRole('button',{name:'Aplicar propuesta',exact:true}).click();
    await page.getByRole('dialog').waitFor({state:'hidden'});
    choices=JSON.parse(await page.getByTestId('decisions').textContent());
    assert.equal(choices.length,1140);assert.ok(choices.every(row=>row.fieldOverrides.pais==='PE'));
    const downloadPromise=page.waitForEvent('download');
    await page.getByRole('button',{name:'Descargar reporte de validación'}).click();
    const download=await downloadPromise;await download.saveAs(resolve(evidence,'reporte-'+width+'.csv'));
    // The offscreen test output is a fixture probe, removed before responsive geometry and screenshots.
    await page.getByTestId('decisions').evaluate(node=>node.style.display='none');
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
    assert.equal(overflow,false,'No page overflow at '+width);
    await page.screenshot({path:resolve(evidence,'revision-'+width+'.png'),fullPage:true});
    assert.deepEqual(errors,[]);results.push({width,rows:1290,corrected:1140,modalCancel:true,excludeRestore:true,overflow:false,pageErrors:errors});
    await context.close();
  }
  await writeFile(resolve(evidence,'resultados.json'),JSON.stringify({kind:'synthetic-real-component-boundary',results},null,2));
  console.log(JSON.stringify(results));
} finally {await browser.close();await new Promise(done=>server.close(done));}
