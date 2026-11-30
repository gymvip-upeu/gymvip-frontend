// Run against a local dev/preview server with an installed Playwright module.
const { chromium } = await import(process.env.GYMVIP_PLAYWRIGHT_MODULE || 'playwright');
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
for(let attempt=0;attempt<100;attempt++){try{const r=await fetch(process.env.QA_BASE_URL || 'http://127.0.0.1:5175');if(r.ok)break;}catch{}if(attempt===99)throw Error('Vite no inició en 50 segundos');await new Promise(resolve=>setTimeout(resolve,500));}
const browser=await chromium.launch({headless:true,...(process.env.GYMVIP_BROWSER_PATH ? {executablePath:process.env.GYMVIP_BROWSER_PATH} : process.platform === 'win32' ? {channel:'msedge'} : {})});
const base=process.env.QA_BASE_URL || 'http://127.0.0.1:5175';
const orgA='11111111-1111-4111-8111-111111111111',orgB='11111111-1111-4111-8111-222222222222';
const a1='22222222-2222-4222-8222-111111111111',a2='22222222-2222-4222-8222-222222222222',b1='22222222-2222-4222-8222-333333333333';
const branches=[{id:a1,organizationId:orgA,name:'A Norte',status:'ACTIVO'},{id:a2,organizationId:orgA,name:'A Sur',status:'ACTIVO'},{id:b1,organizationId:orgB,name:'B Centro',status:'ACTIVO'}];
const contexts=[];const results=[];
async function open(role,path){
 const ctx=await browser.newContext({viewport:{width:1440,height:1000}});contexts.push(ctx);const page=await ctx.newPage();const requests=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(({role,orgA})=>localStorage.setItem('gymvip_session',JSON.stringify({token:'qa-fixture',lastActivity:Date.now(),user:{id:'qa-'+role,email:'qa@example.test',roles:[role],organizationId:orgA,status:'ACTIVO',mfaEnabled:true}})),{role,orgA});
 await page.route('**/*ingest*',r=>r.fulfill({status:200,body:'{}'}));
 await page.route('**/api/v1/**',async route=>{
  const req=route.request(),u=new URL(req.url()),method=req.method();const entry={path:u.pathname,query:Object.fromEntries(u.searchParams),method,body:['POST','PUT'].includes(method)?req.postDataJSON():null};requests.push(entry);
  let body=[];
  if(u.pathname.endsWith('/platform/metrics'))body={revenueSeparationNotice:'Datos sintéticos de QA',totalLicensedOrganizations:2,totalActiveBranches:3};
  else if(u.pathname.endsWith('/platform/licenses'))body=[{id:'license-a',organizationId:orgA,organizationName:'Empresa A',status:'ACTIVA',planCode:'PRO',maxBranches:3,maxUsers:20},{id:'license-b',organizationId:orgB,organizationName:'Empresa B',status:'ACTIVA',planCode:'PRO',maxBranches:3,maxUsers:20}];
  else if(u.pathname.endsWith('/organization/commercial-profile'))body=method==='PUT'?entry.body:{organizationId:u.searchParams.get('organizationId'),headline:u.searchParams.get('organizationId')===orgA?'Ficha Empresa A':'Ficha Empresa B',publishStatus:'BORRADOR'};
  else if(u.pathname.endsWith('/platform/commission-ledger'))body=[{id:'verified',organizationName:'Verificada',verificationStatus:'VERIFIED_SOURCE',collectibleAmountPen:2.7,platformCommissionPen:3,ledgerStatus:'CALCULADA',operationType:'MEMBERSHIP'},{id:'historic',organizationName:'Historica',verificationStatus:'HISTORICAL_PENDING_VERIFICATION',collectibleAmountPen:null,platformCommissionPen:100,ledgerStatus:'CALCULADA',operationType:'MEMBERSHIP'}];
  else if(u.pathname.endsWith('/enterprise/branches'))body=branches;
  else if(u.pathname.includes('/platform/organizations/')&&u.pathname.endsWith('/branches'))body=branches.filter(b=>u.pathname.includes(b.organizationId));
  else if(u.pathname.endsWith('/clients')||u.pathname.endsWith('/coverage'))body={content:[],totalElements:0,totalPages:0};
  else if(u.pathname.endsWith('/dashboard/metrics'))body={totalClients:0,todayAttendance:0,pendingOrders:0};
  else if(u.pathname.endsWith('/payment-links/config'))body={culqiEnabled:false};
  else if(u.pathname.endsWith('/rbac/assignable-roles'))body=[{code:'RECEPCION',displayName:'Colaborador',level:'BRANCH'},{code:'GERENTE_GENERAL',displayName:'Gerente general',level:'ORGANIZATION'}];
  else if(u.pathname.endsWith('/accounts')&&method==='GET')body=[{id:'staff-a',email:'personal@example.test',firstName:'Ana',roles:['RECEPCION'],status:'ACTIVO',organizationId:u.searchParams.get('organizationId')||orgA,primaryBranchId:a1}];
  else if(u.pathname.endsWith('/accounts')&&method==='POST')body={id:'staff-new',...entry.body,roles:[entry.body.role],status:'ACTIVO'};
  else if(u.pathname.endsWith('/inventory'))body=[{supplement_id:'prod-a',name:'Producto A',stock_available:5,stock_reserved:0,min_stock_threshold:2,price_pen:10}];
  else if(u.pathname.endsWith('/suppliers')&&method==='GET')body=[{id:'sup-a',ruc:'20123456789',business_name:'Proveedor A'}];
  else if(u.pathname.endsWith('/reminders/config'))body={enabled:true};
  else if(method==='POST')body={id:'qa-operation',status:'ABIERTA',saved:true};
  await route.fulfill({json:body});
 });
 await page.goto(base+path,{waitUntil:'domcontentloaded',timeout:90000});
 await page.getByRole('button',{name:'Rechazar opcionales',exact:true}).click();
 return {ctx,page,requests,errors};
}
async function navigate(page,path){await page.evaluate(path=>{history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));},path);}
async function selectBranch(page,name){await page.getByRole('combobox',{name:'Sede de operación',exact:true}).click();await page.getByRole('option',{name,exact:true}).click();}
async function company(page,name){await navigate(page,'/plataforma/resumen');const back=page.getByRole('button',{name:'Volver a empresas',exact:true});if(await back.count())await back.click();await page.getByRole('row').filter({hasText:name}).getByRole('button',{name:'Abrir empresa',exact:true}).click();}
try {
 await mkdir('node_modules/.cache/gymvip-qa/relevance-evidence',{recursive:true});
 for(const role of (process.env.GYMVIP_QA_ROLES?.split(',') || ['SUPER_ADMIN','ADMIN_EMPRESA','GERENTE_SEDE','ENTRENADOR'])) {
  const {page,ctx,errors}=await open(role,'/mi-perfil');
  await page.route('**/api/v1/auth/me',r=>r.fulfill({json:{id:'qa-'+role,email:'qa@example.test',firstName:'Ana',lastName:'Pruebas',roles:[role],organizationId:orgA,primaryBranchId:a1,status:'ACTIVO',mfaEnabled:true}}));
  await page.reload({waitUntil:'networkidle'});
  await page.getByRole('button',{name:'Cambiar correo',exact:true}).click();
  for(const width of [1440,390]) {
   await page.setViewportSize({width,height:1000});
   await page.waitForFunction(()=>!matchMedia('(max-width: 768px)').matches || document.querySelector('.app-sidebar').getBoundingClientRect().right<=1);
   if(width===390)assert.equal(await page.locator('.app-sidebar').evaluate(element=>element.inert),true,'menú cerrado fuera del foco');
   const data=await page.getByText('Datos personales',{exact:true}).boundingBox();
   const form=await page.locator('#profile-email-change').boundingBox();
   assert.ok(form.y>data.y+data.height,'correo después de datos');
   const guides=await page.getByText('Modo actual:',{exact:false}).boundingBox();
   const actions=await page.getByRole('button',{name:/Mostrar guías:/}).boundingBox();
   assert.ok(actions.y>=guides.y+guides.height+12,'acciones debajo y separadas');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'sin desbordamiento');
   await page.screenshot({path:'node_modules/.cache/gymvip-qa/relevance-evidence/'+role+'-profile-'+width+'.png',fullPage:true,animations:'disabled'});
  }
  if(role==='SUPER_ADMIN') {
   assert.equal(await page.getByText('MIEMBROS',{exact:true}).count(),0);
   await navigate(page,'/empresas');
   await page.getByRole('heading',{name:'Elige una empresa'}).waitFor();
   assert.equal(await page.getByText('Sin sedes registradas',{exact:true}).count(),0);
   assert.equal(await page.getByRole('button',{name:'Nueva Sede',exact:true}).count(),0);
   await page.route('**/api/v1/support/tickets',r=>r.fulfill({json:[{id:'ticket-1',subject:'Acceso a mi empresa',status:'OPEN',createdAt:'2026-11-30T10:00:00Z',updatedAt:'2026-11-30T11:00:00Z'},{id:'ticket-2',subject:'Problema resuelto',status:'RESOLVED',createdAt:'2026-11-29T10:00:00Z'}]}));
   await navigate(page,'/soporte');
   await page.getByRole('table',{name:'Solicitudes de soporte'}).waitFor();
   await page.getByLabel('Buscar por asunto o contacto').fill('Acceso');
   assert.equal(await page.getByRole('row').count(),2);
   await page.route('**/api/v1/support/tickets/ticket-1',r=>r.fulfill({status:503,json:{message:'Detalle temporalmente no disponible'}}));
   await page.getByRole('button',{name:'Abrir solicitud: Acceso a mi empresa',exact:true}).click();
   await page.getByText('Detalle temporalmente no disponible',{exact:true}).waitFor();
   assert.equal(await page.getByRole('table',{name:'Solicitudes de soporte'}).count(),1,'un fallo de detalle no destruye la lista');
   for(const width of [1440,390]) {
    await page.setViewportSize({width,height:1000});
   await page.waitForFunction(()=>!matchMedia('(max-width: 768px)').matches || document.querySelector('.app-sidebar').getBoundingClientRect().right<=1);
   if(width===390)assert.equal(await page.locator('.app-sidebar').evaluate(element=>element.inert),true,'menú cerrado fuera del foco');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'soporte sin overflow');
    await page.screenshot({path:'node_modules/.cache/gymvip-qa/relevance-evidence/support-'+width+'.png',fullPage:true,animations:'disabled'});
   }
  }
  assert.deepEqual(errors,[]);results.push({role,pageErrors:errors.length});await ctx.close();
 }
 const result={status:'APROBADO',roles:results,profileCaptures:results.length*2,supportCaptures:results.some(row=>row.role==='SUPER_ADMIN')?2:0,mockedApi:true,detailFailurePreservesList:results.some(row=>row.role==='SUPER_ADMIN')};
 await writeFile('node_modules/.cache/gymvip-qa/relevance-evidence/result.json',JSON.stringify(result,null,2));
 console.log(JSON.stringify(result));
} finally {await browser.close();}
