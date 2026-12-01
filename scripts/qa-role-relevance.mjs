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
async function open(role,path,{legacy=false}={}){
 const ctx=await browser.newContext({viewport:{width:1440,height:1000}});contexts.push(ctx);const page=await ctx.newPage();const requests=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(({role,orgA,legacy})=>localStorage.setItem('gymvip_session',JSON.stringify({token:'qa-fixture',lastActivity:Date.now(),user:{id:'qa-'+role,email:'qa@example.test',roles:[role],...(legacy?{}:{organizationId:orgA}),status:'ACTIVO',mfaEnabled:true}})),{role,orgA,legacy});
 await page.route('**/*ingest*',r=>r.fulfill({status:200,body:'{}'}));
 await page.route('**/api/v1/**',async route=>{
  const req=route.request(),u=new URL(req.url()),method=req.method();const entry={path:u.pathname,query:Object.fromEntries(u.searchParams),method,body:['POST','PUT'].includes(method)?req.postDataJSON():null};requests.push(entry);
  let body=[];
  if(u.pathname.endsWith('/platform/metrics'))body={revenueSeparationNotice:'Datos sintéticos de QA',totalLicensedOrganizations:2,totalActiveBranches:3};
  else if(u.pathname.endsWith('/platform/licenses'))body=[{id:'license-a',organizationId:orgA,organizationName:'Empresa A',status:'ACTIVA',planCode:'PRO',maxBranches:3,maxUsers:20},{id:'license-b',organizationId:orgB,organizationName:'Empresa B',status:'ACTIVA',planCode:'PRO',maxBranches:3,maxUsers:20}];
  else if(u.pathname.endsWith('/organization/commercial-profile'))body=method==='PUT'?entry.body:{organizationId:u.searchParams.get('organizationId'),headline:u.searchParams.get('organizationId')===orgA?'Ficha Empresa A':'Ficha Empresa B',publishStatus:'BORRADOR'};
  else if(u.pathname.endsWith('/platform/commission-ledger'))body=[{id:'verified',organizationName:'Verificada',verificationStatus:'VERIFIED_SOURCE',collectibleAmountPen:2.7,platformCommissionPen:3,ledgerStatus:'CALCULADA',operationType:'MEMBERSHIP'},{id:'historic',organizationName:'Historica',verificationStatus:'HISTORICAL_PENDING_VERIFICATION',collectibleAmountPen:null,platformCommissionPen:100,ledgerStatus:'CALCULADA',operationType:'MEMBERSHIP'}];
  else if(u.pathname.endsWith('/enterprise/branches'))body=role==='GERENTE_SEDE'?[branches[0]]:branches;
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
async function company(page,name){await navigate(page,'/plataforma/resumen');const back=page.getByRole('button',{name:'Volver a empresas',exact:true});if(await back.count())await back.click();await page.getByRole('row').filter({hasText:name}).getByRole('button',{name:'Abrir empresa: '+name,exact:true}).click();}
try {
 await mkdir('node_modules/.cache/gymvip-qa/relevance-evidence',{recursive:true});
 for(const role of (process.env.GYMVIP_QA_ROLES?.split(',') || ['SUPER_ADMIN','ADMIN_EMPRESA','GERENTE_SEDE','ENTRENADOR'])) {
  const {page,ctx,errors}=await open(role,'/mi-perfil');
  await page.route('**/api/v1/auth/me',r=>r.fulfill({json:{id:'qa-'+role,email:'qa@example.test',firstName:'Ana',lastName:'Pruebas',roles:[role],organizationId:orgA,primaryBranchId:a1,status:'ACTIVO',mfaEnabled:true}}));
  await page.reload({waitUntil:'networkidle'});
  for(const width of [1440,390]) {
   await page.setViewportSize({width,height:1000});
   await page.waitForFunction(()=>!matchMedia('(max-width: 768px)').matches || document.querySelector('.app-sidebar').getBoundingClientRect().right<=1);
   if(width===390)assert.equal(await page.locator('.app-sidebar').evaluate(element=>element.inert),true,'menú cerrado fuera del foco');
   const data=await page.getByText('Datos personales',{exact:true}).boundingBox();
   const email=await page.getByRole('heading',{name:'Correo de acceso',exact:true}).boundingBox();
   assert.ok(email.y>data.y+data.height,'correo después de datos');
   const guides=await page.getByText('Modo actual:',{exact:false}).boundingBox();
   const actions=await page.getByRole('button',{name:/Mostrar guías:/}).boundingBox();
   assert.ok(actions.y>=guides.y+guides.height+12,'acciones debajo y separadas');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'sin desbordamiento');
   await page.getByRole('button',{name:'Cambiar correo',exact:true}).click();
   await page.getByRole('dialog',{name:'Cambiar correo de acceso',exact:true}).waitFor();
   await page.screenshot({path:'node_modules/.cache/gymvip-qa/relevance-evidence/'+role+'-profile-'+width+'.png',fullPage:true,animations:'disabled'});
   await page.getByRole('button',{name:'Cancelar',exact:true}).click();
  }
  if(role==='SUPER_ADMIN') {
   await navigate(page,'/plataforma/resumen');
   for(const width of [1440,1024,800,768,600,390]) {
    await page.setViewportSize({width,height:1000});
    const openButton=page.getByRole('button',{name:'Abrir empresa: Empresa A',exact:true});await openButton.waitFor();
    const exportButton=page.getByRole('button',{name:'Exportar datos de Empresa A en JSON',exact:true});
    assert.equal((await openButton.innerText()).trim(),'Abrir');
    assert.equal((await exportButton.innerText()).trim(),'Exportar');
    assert.equal(await openButton.locator('svg').count(),1);assert.equal(await exportButton.locator('svg').count(),1);
    const toolbar=page.getByRole('group',{name:'Acciones de la consola'});
    const boxes=await toolbar.getByRole('button').evaluateAll(buttons=>buttons.map(button=>{const r=button.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};}));
    for(const box of boxes)assert.ok(box.height>=40&&box.height<=56,'botones con altura compacta y área táctil suficiente');
    for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];assert.ok(b.x>=a.x+a.width+10||b.y>=a.y+a.height+10,'acciones separadas al menos 10px');}
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'consola sin overflow de página');
    const downloadPromise=page.waitForEvent('download');await exportButton.click();const download=await downloadPromise;
    assert.ok(download.suggestedFilename().endsWith('.json'),'exportación mantiene formato JSON');
    await page.getByRole('alert').filter({hasText:'Exportación histórica portable generada'}).waitFor();
    await page.screenshot({path:'node_modules/.cache/gymvip-qa/relevance-evidence/platform-actions-'+width+'.png',fullPage:true,animations:'disabled'});
   }
   await page.getByRole('button',{name:'Solicitudes B2B',exact:true}).click();await page.waitForURL('**/plataforma/solicitudes');
   await navigate(page,'/plataforma/resumen');await page.getByRole('button',{name:'Simulador Financiero',exact:true}).click();await page.waitForURL('**/plataforma/simulador');
   await navigate(page,'/plataforma/resumen');await page.getByRole('button',{name:'Abrir empresa: Empresa A',exact:true}).click();await page.getByRole('button',{name:'Volver a empresas',exact:true}).click();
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
   await page.getByRole('button',{name:'Cerrar',exact:true}).click();
   await page.getByRole('table',{name:'Solicitudes de soporte'}).waitFor();
   assert.equal(await page.getByRole('table',{name:'Solicitudes de soporte'}).count(),1,'un fallo de detalle no destruye la lista');
   for(const width of [1440,390]) {
    await page.setViewportSize({width,height:1000});
   await page.waitForFunction(()=>!matchMedia('(max-width: 768px)').matches || document.querySelector('.app-sidebar').getBoundingClientRect().right<=1);
   if(width===390)assert.equal(await page.locator('.app-sidebar').evaluate(element=>element.inert),true,'menú cerrado fuera del foco');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'soporte sin overflow');
    await page.screenshot({path:'node_modules/.cache/gymvip-qa/relevance-evidence/support-'+width+'.png',fullPage:true,animations:'disabled'});
   }
  }
  if(role==='SUPER_ADMIN') {
   let ticket={id:'ticket-crud',subject:'Solicitud de prueba',description:'Problema reproducible de la plataforma.',status:'OPEN',capabilities:{canEdit:true,canDelete:true,canReply:true,canManageStatus:true}};
   const mutations=[];
   await page.route('**/api/v1/support/tickets**',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(req.method()==='POST'){ticket={id:'ticket-crud',status:'OPEN',capabilities:{canEdit:true,canDelete:true},...req.postDataJSON()};mutations.push('POST');return route.fulfill({json:ticket});}
    if(req.method()==='PUT'){ticket={...ticket,...req.postDataJSON()};mutations.push('PUT');return route.fulfill({json:ticket});}
    if(req.method()==='DELETE'){assert.ok(req.postDataJSON().reason.length>=8);mutations.push('DELETE');ticket=null;return route.fulfill({status:204});}
    return route.fulfill({json:url.pathname.endsWith('/tickets')?(ticket?[ticket]:[]):{ticket,messages:[],attachments:[]}});
   });
   await page.getByRole('button',{name:'Actualizar',exact:true}).click();
   await page.getByLabel('Buscar por asunto o contacto').fill('');
   await page.getByRole('button',{name:'Abrir solicitud: Solicitud de prueba',exact:true}).click();
   const dialog=page.getByRole('dialog',{name:'Detalle de solicitud',exact:true});await dialog.waitFor();
   await dialog.getByText('Problema reproducible de la plataforma.',{exact:true}).waitFor();
   assert.equal(await dialog.getByRole('textbox',{name:/^Asunto/}).count(),0,'detalle inicialmente de lectura');
   await dialog.getByRole('button',{name:'Cerrar',exact:true}).click();
   await page.getByRole('button',{name:'Editar solicitud: Solicitud de prueba',exact:true}).click();
   await page.getByRole('dialog').getByRole('textbox',{name:/^Asunto/}).fill('Asunto actualizado');
   await page.getByRole('button',{name:'Guardar cambios',exact:true}).click();
   await page.getByRole('dialog').getByText('Solicitud actualizada.',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Cerrar',exact:true}).click();
   await page.getByRole('button',{name:'Eliminar solicitud: Asunto actualizado',exact:true}).click();
   await page.getByRole('textbox',{name:/^Motivo de eliminación/}).fill('Solicitud duplicada de prueba');
   await page.getByRole('dialog').getByRole('button',{name:'Eliminar solicitud',exact:true}).click();
   await page.getByRole('dialog').waitFor({state:'hidden'});
   await page.getByRole('button',{name:'Agregar solicitud',exact:true}).click();
   await page.getByLabel('Empresa de la solicitud').click();await page.getByRole('option',{name:'Empresa A',exact:true}).click();
   await page.getByRole('dialog').getByRole('textbox',{name:/^Asunto/}).fill('Nueva solicitud');
   await page.getByLabel('Describe el problema').fill('Descripción completa de la nueva solicitud.');
   await page.getByRole('button',{name:'Crear solicitud',exact:true}).click();
   await page.getByRole('dialog',{name:'Detalle de solicitud',exact:true}).getByText('Nueva solicitud',{exact:true}).waitFor();
   assert.deepEqual(mutations,['PUT','DELETE','POST']);
   await page.getByRole('button',{name:'Cerrar',exact:true}).click();
  }
  if(role==='GERENTE_SEDE') {
   await navigate(page,'/miembros');
   await page.getByText('Esta sede aún no tiene miembros registrados',{exact:true}).waitFor();
   await page.getByText('Solo se muestran los miembros de tu sede asignada.',{exact:true}).waitFor();
   assert.equal(await page.getByRole('button',{name:'Importar Miembros',exact:true}).count(),0);
   const empty=page.getByRole('status').filter({hasText:'Esta sede aún no tiene miembros registrados'});
   assert.equal((await empty.innerText()).includes('Importar'),false);
   await page.getByRole('textbox',{name:'Buscar miembros',exact:true}).fill('MAR-9999');
   assert.equal(await page.getByText('Esta sede aún no tiene miembros registrados',{exact:true}).count(),1,'escribir no equivale a aplicar el filtro');
   await page.getByRole('button',{name:'Buscar',exact:true}).click();
   await page.getByText('No hay coincidencias en este ámbito',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Limpiar',exact:true}).click();
   await page.getByText('Esta sede aún no tiene miembros registrados',{exact:true}).waitFor();
   await page.screenshot({path:'node_modules/.cache/gymvip-qa/relevance-evidence/directory-empty-390.png',fullPage:true,animations:'disabled'});
  }
  assert.deepEqual(errors,[]);results.push({role,pageErrors:errors.length});await ctx.close();
 }
 const legacy=await open('GERENTE_SEDE','/empresas',{legacy:true});
 await legacy.page.getByText('A Norte',{exact:true}).waitFor();
 assert.equal(await legacy.page.getByRole('heading',{name:'Elige una empresa'}).count(),0);
 assert.equal(legacy.requests.some(r=>r.path.includes('/platform/')),false,'responsable no llama consola de plataforma');
 assert.deepEqual(legacy.errors,[]);await legacy.ctx.close();
 const emailQa=await open('SUPER_ADMIN','/mi-perfil');
 let emailAttempts=0;let confirmed=false;
 await emailQa.page.route('**/api/v1/auth/me/email-change',r=>{emailAttempts++;return r.fulfill(emailAttempts===1?{status:409,json:{code:'EMAIL_CHANGE_DELIVERY_UNAVAILABLE',message:'No pudimos enviar el código.'}}:{json:{challengeId:'qa-email-change',expiresInMinutes:10}});});
 await emailQa.page.route('**/api/v1/auth/me/email-change/qa-email-change/confirm',r=>{assert.deepEqual(r.request().postDataJSON(),{code:'123456'});confirmed=true;return r.fulfill({json:{reauthenticationRequired:true}});});
 await emailQa.page.setViewportSize({width:390,height:1000});
 await emailQa.page.getByRole('button',{name:'Cambiar correo',exact:true}).click();
 const emailDialog=emailQa.page.getByRole('dialog',{name:'Cambiar correo de acceso',exact:true});
 await emailDialog.getByRole('textbox',{name:/^Nuevo correo/}).fill('new-qa@example.test');
 await emailDialog.getByLabel('Contraseña actual',{exact:false}).fill('synthetic-test-password');
 await emailDialog.getByRole('button',{name:'Enviar código',exact:true}).click();
 await emailDialog.getByRole('alert').filter({hasText:'Se conserva tu correo actual'}).waitFor();
 assert.equal(await emailDialog.getByLabel('Contraseña actual',{exact:false}).inputValue(),'','error borra contraseña');
 await emailQa.page.screenshot({path:'node_modules/.cache/gymvip-qa/relevance-evidence/profile-email-error-390.png',fullPage:true,animations:'disabled'});
 await emailDialog.getByLabel('Contraseña actual',{exact:false}).fill('synthetic-test-password');
 await emailDialog.getByRole('button',{name:'Enviar código',exact:true}).click();
 const verification=emailQa.page.getByRole('dialog',{name:'Verifica tu nuevo correo',exact:true});
 await verification.getByRole('textbox',{name:/^Código de verificación/}).fill('123456');
 await verification.getByRole('button',{name:'Verificar y cambiar correo',exact:true}).click();
 await emailQa.page.waitForFunction(()=>localStorage.getItem('gymvip_session')===null);await emailQa.page.getByRole('button',{name:/^Iniciar sesión$/i}).waitFor();assert.equal(confirmed,true);assert.equal(emailAttempts,2);
 assert.deepEqual(emailQa.errors,[]);await emailQa.ctx.close();
 const result={status:'APROBADO',platformActionsVerified:results.some(row=>row.role==='SUPER_ADMIN'),emailModalVerificationMocked:true,legacyBranchScopeVerified:true,directoryScopeEmptyVerified:results.some(row=>row.role==='GERENTE_SEDE'),supportModalCrudVerified:true,roles:results,profileCaptures:results.length*2,supportCaptures:results.some(row=>row.role==='SUPER_ADMIN')?2:0,mockedApi:true,detailFailurePreservesList:results.some(row=>row.role==='SUPER_ADMIN')};
 await writeFile('node_modules/.cache/gymvip-qa/relevance-evidence/result.json',JSON.stringify(result,null,2));
 console.log(JSON.stringify(result));
} finally {await browser.close();}
