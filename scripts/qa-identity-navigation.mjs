import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir,readFile,writeFile } from 'node:fs/promises';
import { resolve,sep,extname } from 'node:path';
import { chromium } from 'playwright';

// Product UI regression with synthetic identity/HTTP. Never uses a user browser or Azure credentials.
const output=resolve('node_modules/.cache/gymvip-qa/identity-navigation');await mkdir(output,{recursive:true});
const results=[];await writeFile(resolve(output,'results.json'),JSON.stringify({status:'RUNNING',cases:[]}));
let server,browser;
try{
 let base=process.env.QA_BASE_URL;
 if(!base){
  const bundle=resolve('node_modules/.cache/gymvip-azure/package/dist');await readFile(resolve(bundle,'index.html'));
  const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml'};
  server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://127.0.0.1').pathname;
   if(path.startsWith('/api/')){res.writeHead(502);res.end();return;}
   let file=resolve(bundle,'.'+decodeURIComponent(path));assert.ok(file.startsWith(bundle+sep));
   let data;try{data=await readFile(file);}catch{file=resolve(bundle,'index.html');data=await readFile(file);}
   res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(data);
  }catch{res.writeHead(404);res.end();}});
  await new Promise((done,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',done);});base='http://127.0.0.1:'+server.address().port;
 }
 assert.ok(new URL(base).protocol==='http:'&&['127.0.0.1','localhost'].includes(new URL(base).hostname));assert.equal(new URL(base).origin,base);
 const company='11111111-1111-4111-8111-111111111111',branch='22222222-2222-4222-8222-111111111111';
 browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 const cases=process.env.QA_IDENTITY_CASE?[process.env.QA_IDENTITY_CASE]:['login','business','training','legacy-branch','platform-unselected','replaced-session'];
 assert.ok(cases.every(c=>['login','business','training','legacy-branch','platform-unselected','replaced-session'].includes(c)));
 for(const width of [390,1440])for(const scenario of cases){
  const context=await browser.newContext({viewport:{width,height:1050},reducedMotion:'reduce',serviceWorkers:'block'});
  const page=await context.newPage();page.setDefaultTimeout(20000);
  const identity={id:'operator',email:'operator@example.test',roles:[scenario==='platform-unselected'?'SUPER_ADMIN':'ADMIN_EMPRESA'],organizationId:scenario==='legacy-branch'?null:company,primaryBranchId:scenario==='legacy-branch'?branch:null,status:'ACTIVO'};
  const login={token:'synthetic-identity-session',id:identity.id,email:identity.email,roles:identity.roles,mfaRequired:false};
  const nextCompany='11111111-1111-4111-8111-222222222222',nextBranch='22222222-2222-4222-8222-222222222222';
  const nextLogin={...login,token:'synthetic-next-session',id:'next-operator',email:'next@example.test'};
  let releaseOld,oldStarted;
  const oldReleased=new Promise(done=>{releaseOld=done;}),oldCaptured=new Promise(done=>{oldStarted=done;});
  const requests=[],errors=[],warnings=[];page.on('pageerror',()=>errors.push('pageerror'));
  page.on('console',message=>{if(['warning','error'].includes(message.type())&&warnings.length<8)warnings.push(message.text().slice(0,350));});
  if(scenario!=='login')await context.addInitScript(login=>localStorage.setItem('gymvip_session',JSON.stringify({token:login.token,user:{id:login.id,email:login.email,roles:login.roles},lastActivity:Date.now()})),login);
  await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.fallback():route.abort());
  await context.route('**/api/v1/**',async route=>{
   const request=route.request(),url=new URL(request.url());requests.push({method:request.method(),path:url.pathname,query:Object.fromEntries(url.searchParams)});
   const next=request.headers().authorization==='Bearer '+nextLogin.token;
   let data=[];
   if(url.pathname==='/api/v1/auth/login')data=scenario==='replaced-session'?nextLogin:login;
   else if(url.pathname==='/api/v1/auth/me'){
    if(scenario==='replaced-session'&&!next){oldStarted();await oldReleased;}
    data=next?{...identity,id:nextLogin.id,email:nextLogin.email,organizationId:nextCompany}:identity;
   }
   else if(url.pathname.endsWith('/preferences'))data={};
   else if(url.pathname.endsWith('/branches'))data=[{id:next?nextBranch:branch,organizationId:next?nextCompany:company,name:next?'Sede nueva QA':'Sede QA',code:'SEDE-QA',status:'ACTIVO',capacity:100}];
   else if(url.pathname.endsWith('/public/business-types'))data=[{code:'GYM',label:'Gimnasio',activityLabel:'Entrenamiento'}];
   else if(url.pathname.endsWith('/organization/business-profile'))data={organizationId:next?nextCompany:company,configured:true,primaryType:'GYM',disciplines:['GYM'],revision:1};
   else if(url.pathname.endsWith('/training/spaces'))data=[{id:'33333333-3333-4333-8333-111111111111',organizationId:company,branchId:branch,name:'Sala QA',code:'ESP-A1B2C3',status:'ACTIVO',capacity:20,revision:1}];
   return route.fulfill({json:data});
  });
  try{
   await page.goto(base+(scenario==='login'?'/login':['business','replaced-session'].includes(scenario)?'/empresas':'/clases'),{waitUntil:'domcontentloaded'});
   const privacy=page.getByRole('button',{name:'Rechazar opcionales',exact:true});if(await privacy.count())await privacy.click();
   if(scenario==='login'){
    await page.getByLabel('Correo Institucional',{exact:true}).fill(identity.email);await page.getByLabel('Contraseña',{exact:true}).fill('Synthetic-QA-Only-42!');
    await page.getByRole('button',{name:'Iniciar Sesión',exact:true}).click();
    await page.locator('#app-sidebar').waitFor({state:'attached'});
    await page.waitForFunction(()=>window.location.pathname.toLowerCase().replace(/\/$/,'')!=='/login');
    assert.equal(await page.getByRole('heading',{name:'Ruta No Encontrada',exact:true}).count(),0,'Successful login must leave the auth-only URL');
    assert.ok(!['/login','/404','/403'].includes(new URL(page.url()).pathname));
   }else if(scenario==='replaced-session'){
    let captureTimer;
    try {
     await Promise.race([oldCaptured,new Promise((_,reject)=>{captureTimer=setTimeout(()=>reject(new Error('Previous identity request not observed')),20000);})]);
    } finally { clearTimeout(captureTimer); }
    const menu=page.getByRole('button',{name:'Abrir menú de navegación',exact:true});if(await menu.count())await menu.click();
    await page.getByRole('button',{name:'Cerrar sesión',exact:true}).click();
    await page.getByLabel('Correo Institucional',{exact:true}).fill(nextLogin.email);await page.getByLabel('Contraseña',{exact:true}).fill('Synthetic-QA-Only-42!');
    await page.getByRole('button',{name:'Iniciar Sesión',exact:true}).click();
    await page.waitForFunction(()=>!document.querySelector('#login-email'));
    await page.getByRole('cell',{name:'Sede nueva QA',exact:true}).waitFor({state:'visible'});
    await page.getByRole('combobox',{name:'Tipo principal',exact:true}).waitFor({state:'visible'});
    await page.waitForFunction(()=>!document.querySelector('main [role="progressbar"]'));
    assert.ok(requests.some(r=>r.path.endsWith('/organization/business-profile')&&r.query.organizationId===nextCompany));
    const after=requests.length;
    const oldFinished=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/v1/auth/me'&&response.request().headers().authorization==='Bearer '+login.token);
    releaseOld();await(await oldFinished).finished();
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    assert.equal(await page.getByRole('cell',{name:'Sede nueva QA',exact:true}).count(),1);
    assert.ok(!requests.slice(after).some(r=>r.query.organizationId===company),'The delayed previous identity must not restore the previous company');
   }else if(scenario==='platform-unselected'){
    await page.getByRole('combobox',{name:'Empresa de trabajo',exact:true}).waitFor({state:'visible'});
    assert.equal(await page.getByRole('heading',{name:'Espacios de entrenamiento',exact:true}).count(),0);
    assert.equal(requests.filter(r=>r.path.endsWith('/training/spaces')||r.path.endsWith('/organization/business-profile')).length,0,'The personal company of SUPER_ADMIN must not select a tenant implicitly');
   }else if(scenario==='business'){
    await page.getByRole('cell',{name:'Sede QA',exact:true}).waitFor({state:'visible'});
    const businessType=page.getByRole('combobox',{name:'Tipo principal',exact:true});
    await businessType.waitFor({state:'visible'});assert.equal(await businessType.innerText(),'Gimnasio');
    assert.equal(await page.getByText('No se pudo interpretar la configuración. Actualiza antes de continuar.',{exact:true}).count(),0);
    assert.equal(await page.getByText('Selecciona una empresa para consultar esta configuración.',{exact:true}).count(),0,'The authenticated company must reach the business profile');
    assert.ok(requests.some(r=>r.path.endsWith('/organization/business-profile')&&r.query.organizationId===company));
   }else{
    await page.getByRole('heading',{name:'Nueva Clase Grupal',exact:true}).waitFor({state:'visible'});
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    const panels=await page.getByRole('heading',{name:'Espacios de entrenamiento',exact:true}).count();
    console.log(JSON.stringify({scenario,width,panels,spaceQueries:requests.filter(r=>r.path.endsWith('/training/spaces')).length,warnings}));
    assert.equal(panels,1,'A class page must render exactly one spaces panel across identity hydration');
    await page.getByRole('heading',{name:'Sala QA',exact:true}).waitFor({state:'visible'});
    assert.ok(requests.some(r=>r.path.endsWith('/training/spaces')&&r.query.organizationId===company&&r.query.branchId===branch));
    assert.equal(await page.getByText('Selecciona una empresa y una sede para consultar sus espacios.',{exact:true}).count(),0);
    for(let refresh=0;refresh<2;refresh++){
     const next=page.waitForResponse(response=>new URL(response.url()).pathname.endsWith('/training/spaces'));
     await page.getByRole('heading',{name:'Espacios de entrenamiento',exact:true}).locator('..').locator('..').getByRole('button',{name:'Actualizar',exact:true}).click();await next;
     await page.getByRole('heading',{name:'Sala QA',exact:true}).waitFor({state:'visible'});
     assert.equal(await page.getByRole('heading',{name:'Espacios de entrenamiento',exact:true}).count(),1,'Refresh must not accumulate duplicate panels');
    }
   }
   assert.equal(errors.length,0);
   assert.ok(!warnings.some(text=>/same key|Maximum update/.test(text)),'No duplicate sibling keys or render loops');
   assert.ok(requests.every(r=>r.method==='GET'||['login','replaced-session'].includes(scenario)&&r.path==='/api/v1/auth/login'||scenario==='replaced-session'&&r.path==='/api/v1/auth/logout'));
   await page.screenshot({path:resolve(output,scenario+'-'+width+'.png'),fullPage:false});results.push({scenario,width,status:'PASS'});
  }finally{releaseOld();await context.close();}
 }
 await writeFile(resolve(output,'results.json'),JSON.stringify({status:'PASS',cases:results},null,2));console.log(JSON.stringify({status:'PASS',cases:results.length,mode:'synthetic-http-ui'}));
}catch(e){await writeFile(resolve(output,'results.json'),JSON.stringify({status:'FAIL',cases:results,reason:e.message},null,2));throw e;}
finally{await browser?.close();if(server)await new Promise(done=>server.close(done));}
