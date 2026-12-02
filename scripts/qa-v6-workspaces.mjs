import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const base=process.env.QA_BASE_URL||'http://127.0.0.1:5176';
assert.ok(['127.0.0.1','localhost'].includes(new URL(base).hostname));
const evidence=resolve(process.env.QA_EVIDENCE_DIR||'../documentos/GYM-VIP-V6/qa-web');await mkdir(evidence,{recursive:true});
const orgA='11111111-1111-4111-8111-111111111111',orgB='11111111-1111-4111-8111-222222222222';
const branchA='22222222-2222-4222-8222-111111111111',branchB='22222222-2222-4222-8222-222222222222';
const venues=[{id:branchA,organizationId:orgA,name:'Sede A Norte',status:'ACTIVO',code:'a-norte'},{id:'22222222-2222-4222-8222-333333333333',organizationId:orgA,name:'Sede A Sur',status:'ACTIVO',code:'a-sur'},{id:branchB,organizationId:orgB,name:'Sede B Centro',status:'ACTIVO',code:'b-centro'}];
const pause=milliseconds=>new Promise(done=>setTimeout(done,milliseconds));
async function assertReviewHeading(dialog) {
  const caption=dialog.locator('#company-review-title > span');
  assert.equal(await caption.evaluate(element=>getComputedStyle(element).display),'block','subtitle must render below the dialog title');
}
async function open(browser,width,role='SUPER_ADMIN',path='/inicio',behavior={}) {
  const context=await browser.newContext({viewport:{width,height:1000},timezoneId:'America/Lima',reducedMotion:'reduce'});
  const page=await context.newPage();page.setDefaultTimeout(30_000);
  const calls=[],errors=[];page.on('pageerror',error=>errors.push(error.message));
  const actor={id:'qa-'+role,email:'operator@example.test',roles:[role],firstName:'Operador',lastName:'QA',status:'ACTIVO',mfaEnabled:true,...(role==='SUPER_ADMIN'?{}:{organizationId:orgA,primaryBranchId:branchA})};
  let request={id:'request-qa',trackingCode:'QA-B2B-2026',businessName:'Empresa sintética de revisión fiscal',commercialName:'Gimnasio sintético de revisión con nombre extenso',ruc:'20123456789',contactName:'Responsable sintético',contactEmail:'contact@example.test',city:'Lima',district:'Centro',branchesCount:2,requestedPlanCode:'PRO',status:'RECIBIDA',createdAtUtc:new Date().toISOString(),fiscalStatus:'OBSERVADO',fiscalCondition:'OBSERVADO',legalAccepted:false};
  await page.addInitScript(user=>localStorage.setItem('gymvip_session',JSON.stringify({token:'qa-session-'+user.id,lastActivity:Date.now(),user})),actor);
  await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(base).origin?route.fallback():route.abort());
  await page.route('**/api/v1/**',async route=>{
    const req=route.request(),url=new URL(req.url()),method=req.method();
    const entry={path:url.pathname,query:Object.fromEntries(url.searchParams),method,body:['POST','PUT','PATCH'].includes(method)?req.postDataJSON():null};calls.push(entry);
    let body=[],status=200;
    if(url.pathname.endsWith('/auth/me'))body=actor;
    else if(url.pathname.endsWith('/preferences'))body={};
    else if(url.pathname.endsWith('/platform/licenses'))body=[{id:'lic-a',organizationId:orgA,organizationName:'Empresa sintética A',status:'ACTIVA',planCode:'PRO'},{id:'lic-b',organizationId:orgB,organizationName:'Empresa sintética B',status:'ACTIVA',planCode:'PRO'}];
    else if(url.pathname.includes('/platform/organizations/')&&url.pathname.endsWith('/branches'))body=venues.filter(item=>url.pathname.includes(item.organizationId));
    else if(url.pathname.endsWith('/enterprise/branches'))body=venues.filter(item=>!entry.query.organizationId||item.organizationId===entry.query.organizationId);
    else if(url.pathname.endsWith('/accounts')&&method==='GET') {
      if(behavior.slowA&&entry.query.organizationId===orgA)await pause(700);
      body=[{id:'staff-'+entry.query.organizationId,email:'employee@example.test',firstName:entry.query.organizationId===orgB?'Colaborador B':'Colaborador A',lastName:'Sintético',roles:['RECEPCION'],status:'ACTIVO',organizationId:entry.query.organizationId,primaryBranchId:entry.query.organizationId===orgB?branchB:branchA}];
    }
    else if(url.pathname.endsWith('/rbac/assignable-roles'))body=[{code:'RECEPCION',displayName:'Recepción',level:'BRANCH'}];
    else if(url.pathname.endsWith('/company-requests'))body=[request];
    else if(url.pathname.endsWith('/fiscal-checks')){if(behavior.historyFailure){status=503;body={message:'Historial fiscal temporalmente no disponible.'};}else body=[];}
    else if(url.pathname.endsWith('/verify-ruc')){status=503;body={code:'PROVIDER_NOT_CONFIGURED',message:'La consulta fiscal requiere configurar el proveedor en el servidor.'};}
    else if(url.pathname.endsWith('/verification')&&method==='PUT') {request={...request,...entry.body,fiscalReviewedAt:new Date().toISOString(),verifiedContactAt:entry.body.contactConfirmed?new Date().toISOString():null};body=request;}
    else if(url.pathname.endsWith('/platform/metrics'))body={revenueSeparationNotice:'Datos sintéticos de QA'};
    else if(url.pathname.endsWith('/clients')||url.pathname.endsWith('/coverage'))body={content:[],totalElements:0,totalPages:0};
    else if(url.pathname.endsWith('/dashboard/metrics'))body={totalClients:0,todayAttendance:0,pendingOrders:0};
    else if(url.pathname.endsWith('/payment-links/config'))body={culqiEnabled:false};
    try{await route.fulfill({status,json:body});}catch(error){if(!req.failure())throw error;}
  });
  await page.goto(base+path,{waitUntil:'domcontentloaded',timeout:90_000});
  await page.getByRole('button',{name:'Rechazar opcionales',exact:true}).click();
  return {context,page,calls,errors};
}
async function select(page,label,option) {
  await page.getByRole('combobox',{name:label}).click();
  await page.getByRole('option',{name:option,exact:true}).click();
}
async function geometry(page) {
  await page.waitForFunction(()=>!matchMedia('(max-width:768px)').matches||document.querySelector('.app-sidebar')?.getBoundingClientRect().right<=1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no page overflow');
  const sidebar=page.locator('.app-sidebar');if(await sidebar.count()&&page.viewportSize().width<=768)assert.equal(await sidebar.evaluate(node=>node.inert),true);
}
const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
const results=[];
try {
  for(const width of process.env.QA_V6_WIDTHS?process.env.QA_V6_WIDTHS.split(',').map(Number):[320,390,768,1440]) {
    const {context,page,calls,errors}=await open(browser,width);
    try {
      await page.getByRole('heading',{name:'Centro de espacios de trabajo',exact:true}).waitFor();
      console.log('QA Beta '+width);
      await page.waitForURL('**/modulos');await geometry(page);
      await page.screenshot({path:resolve(evidence,'centro-'+width+'.png'),fullPage:true});
      await page.getByLabel('Buscar espacio de trabajo').fill('Personal');
      await page.getByRole('button',{name:'Guardar favorito',exact:true}).click();
      await page.getByRole('button',{name:'Abrir espacio Personal, roles y permisos',exact:true}).click();
      await page.waitForURL('**/personal');
      await select(page,'Empresa de trabajo','Empresa sintética B');
      await page.getByText('Colaborador B Sintético',{exact:true}).waitFor();
      await select(page,'Sede de trabajo','Sede B Centro');
      await page.waitForFunction(()=>document.body.textContent.includes('Colaborador B Sintético'));
      assert.ok(calls.some(call=>call.path.endsWith('/accounts')&&call.query.organizationId===orgB&&call.query.branchId===branchB));
      await geometry(page);await page.screenshot({path:resolve(evidence,'personal-'+width+'.png'),fullPage:true});
      await page.getByRole('button',{name:'Centro de espacios',exact:true}).click();
      await page.getByRole('heading',{name:'Accesos recientes',exact:true}).waitFor();
      await page.getByRole('button',{name:'Abrir espacio Empresas y sedes',exact:true}).click();
      await page.waitForURL('**/empresas');
      await select(page,'Empresa de trabajo','Empresa sintética A');
      await select(page,'Sede de trabajo','Sede A Norte');
      await page.getByText('Sede A Norte',{exact:true}).last().waitFor();
      assert.equal(await page.getByText('Sede B Centro',{exact:true}).count(),0);
      await geometry(page);await page.screenshot({path:resolve(evidence,'sedes-'+width+'.png'),fullPage:true});
      await page.getByRole('button',{name:'Centro de espacios',exact:true}).click();
      await page.getByRole('button',{name:'Abrir espacio Afiliaciones B2B',exact:true}).click();
      await page.getByRole('button',{name:/^Revisar solicitud de Gimnasio sintético/}).click();
      const dialog=page.getByRole('dialog',{name:'Revisar solicitud de afiliación',exact:false});await dialog.waitFor();await assertReviewHeading(dialog);
      assert.ok(await dialog.getByRole('button',{name:'Aprobar y crear',exact:true}).isDisabled());
      await dialog.getByText('Sin verificar',{exact:true}).first().waitFor();
      await dialog.getByRole('button',{name:'Consultar RUC',exact:true}).click();
      await dialog.getByText(/La consulta automática no está configurada/).waitFor();
      await page.screenshot({path:resolve(evidence,'fiscal-error-'+width+'.png'),fullPage:true});
      assert.equal(await dialog.getByLabel('Referencia de evidencia de representación').inputValue(),'');
      assert.equal(await dialog.getByRole('checkbox',{name:/Comprobé el control/}).isChecked(),false);
      await dialog.getByRole('button',{name:'Más acciones',exact:true}).click();
      await page.getByRole('menuitem',{name:'Observar solicitud',exact:true}).click();
      assert.ok(await dialog.getByRole('button',{name:'Confirmar observación',exact:true}).isDisabled());
      await dialog.getByLabel('Observaciones de la revisión').fill('Observación sintética de QA, sin envío.');
      assert.ok(await dialog.getByRole('button',{name:'Confirmar observación',exact:true}).isEnabled());
      await dialog.getByRole('button',{name:'Cancelar decisión',exact:true}).click();
      assert.equal(calls.filter(call=>call.path.endsWith('/review')).length,0,'cancelled decisions do not mutate requests');
      await select(page,'Estado fiscal del RUC','Activo');await select(page,'Condición del domicilio','Habido');
      await dialog.getByLabel('Razón social verificada en SUNAT').fill('Empresa sintética verificada');
      await dialog.getByLabel('Referencia de evidencia de representación').fill('Expediente-QA-Representación-123');
      await dialog.getByRole('checkbox',{name:'Registrar una consulta manual de SUNAT',exact:true}).check();
      assert.equal(await dialog.getByLabel('Fecha y hora real de consulta (hora local)').inputValue(),'');
      assert.equal(await dialog.getByLabel('Referencia de evidencia fiscal').inputValue(),'');
      await select(page,'Fuente de consulta manual','SUNAT · consulta manual oficial');
      const localTime=new Date(Date.now()-6*3600_000).toISOString().slice(0,16);
      await dialog.getByLabel('Fecha y hora real de consulta (hora local)').fill(localTime);
      await dialog.getByLabel('Referencia de evidencia fiscal').fill('Expediente-QA-Fiscal-123');
      await dialog.getByRole('checkbox',{name:/Comprobé el control/}).check();
      await page.screenshot({path:resolve(evidence,'fiscal-manual-'+width+'.png'),fullPage:true});
      await dialog.getByRole('button',{name:'Guardar revisión',exact:true}).click();
      await dialog.getByText('Revisión guardada. Comprueba los requisitos pendientes antes de aprobar.',{exact:true}).waitFor();
      const saved=calls.findLast(call=>call.path.endsWith('/verification')&&call.method==='PUT');
      assert.equal(saved.body.fiscalSource,'SUNAT_MANUAL');assert.equal(saved.body.fiscalEvidenceReference,'Expediente-QA-Fiscal-123');assert.ok(saved.body.fiscalCheckedAt.endsWith('Z'));
      assert.equal(saved.body.contactConfirmed,true);assert.equal(calls.filter(call=>call.path.endsWith('/approve')).length,0,'saving verification never approves');
      assert.ok(await dialog.getByRole('button',{name:'Aprobar y crear',exact:true}).isDisabled(),'missing legal acceptance still blocks approval');
      await dialog.getByRole('button',{name:'Cerrar',exact:true}).click();await dialog.waitFor({state:'hidden'});
      await geometry(page);await page.screenshot({path:resolve(evidence,'solicitudes-'+width+'.png'),fullPage:true});
      await page.getByRole('button',{name:'Usar navegación anterior',exact:true}).click();
      await page.waitForURL('**/plataforma/resumen');
      assert.match(await page.getByRole('combobox',{name:'Sede operativa',exact:true}).textContent(),/Sede A Norte/,'returning to the console preserves the selected venue');
      assert.equal(await page.getByRole('heading',{name:'Centro de espacios de trabajo',exact:true}).count(),0);
      await page.getByRole('button',{name:'Probar centro de espacios Beta',exact:true}).click();
      await page.getByRole('heading',{name:'Centro de espacios de trabajo',exact:true}).waitFor();
      assert.deepEqual(errors,[]);results.push({width,beta:true,inlineContext:true,manualEvidence:true,provider503NotObserved:true,approvalCalls:0,legacyReturn:true,pageErrors:errors});
      console.log('APROBADO workspace '+width);
    }catch(error){await page.screenshot({path:resolve(evidence,'fallo-'+width+'.png'),fullPage:true});throw error;}
    finally{await context.close();}
  }
  if(!process.env.QA_V6_WIDTHS)for(const width of [360,1024,1280,1920]) {
    const extra=await open(browser,width,'SUPER_ADMIN','/inicio',{historyFailure:width===1024});
    try {
      await extra.page.getByRole('heading',{name:'Centro de espacios de trabajo',exact:true}).waitFor();await geometry(extra.page);
      await extra.page.screenshot({path:resolve(evidence,'centro-'+width+'.png'),fullPage:true});
      await extra.page.getByRole('button',{name:'Abrir espacio Afiliaciones B2B',exact:true}).click();
      const review=extra.page.getByRole('button',{name:/^Revisar solicitud de Gimnasio sintético/});await review.waitFor();
      const action=await review.boundingBox();assert.ok(action.x>=0&&action.x+action.width<=width,'primary review action remains visible');
      await review.click();const dialog=extra.page.getByRole('dialog',{name:'Revisar solicitud de afiliación',exact:false});await dialog.waitFor();await assertReviewHeading(dialog);
      const bounds=await dialog.boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1,'dialog stays inside viewport');
      if(width===1024)await dialog.getByText(/No se pudo cargar el historial fiscal/).waitFor();
      await extra.page.screenshot({path:resolve(evidence,'revision-'+width+'.png'),fullPage:true});
      await dialog.getByRole('button',{name:'Cerrar',exact:true}).click();await dialog.waitFor({state:'hidden'});await review.waitFor();await geometry(extra.page);
      assert.equal(extra.calls.filter(call=>call.path.endsWith('/verify-ruc')||call.path.endsWith('/approve')||call.path.endsWith('/verification')).length,0);
      assert.deepEqual(extra.errors,[]);results.push({width,geometryOnly:true,primaryActionVisible:true,historyFailurePreservesList:width===1024,pageErrors:extra.errors});console.log('APROBADO geometría '+width);
    }finally{await extra.context.close();}
  }
  const slow=await open(browser,390,'SUPER_ADMIN','/personal',{slowA:true});
  try {
    const accountRequest=slow.page.waitForRequest(request=>new URL(request.url()).pathname.endsWith('/accounts')&&new URL(request.url()).searchParams.get('organizationId')===orgA);
    await select(slow.page,'Empresa de trabajo','Empresa sintética A');
    await accountRequest;
    await select(slow.page,'Empresa de trabajo','Empresa sintética B');
    await slow.page.getByText('Colaborador B Sintético',{exact:true}).waitFor();await pause(800);
    assert.equal(await slow.page.getByText('Colaborador A Sintético',{exact:true}).count(),0);
    results.push({staleCompanyResponseDiscarded:true});
  }finally{await slow.context.close();}
  for(const role of ['ADMIN_EMPRESA','GERENTE_SEDE','RECEPCION','ENTRENADOR']) {
    const other=await open(browser,390,role,'/mi-perfil');
    try {
      await other.page.getByText('Datos personales',{exact:true}).waitFor();assert.equal(await other.page.getByRole('button',{name:/Probar centro de espacios Beta/}).count(),0);assert.equal(await other.page.getByRole('combobox',{name:'Empresa de trabajo',exact:true}).count(),0);
      if(role==='ADMIN_EMPRESA') {
        await other.page.evaluate(()=>{history.pushState({},'','/empresas');dispatchEvent(new PopStateEvent('popstate'));});
        await other.page.getByText('Sede A Sur',{exact:true}).waitFor();
        assert.equal(await other.page.getByRole('combobox',{name:'Empresa de trabajo',exact:true}).count(),0);
      }
      assert.deepEqual(other.errors,[]);results.push({role,betaAbsent:true});
    }
    finally{await other.context.close();}
  }
  await writeFile(resolve(evidence,'resultados.json'),JSON.stringify({status:'APROBADO',mockedApi:true,results},null,2));console.log(JSON.stringify(results));
}finally{await browser.close();}
