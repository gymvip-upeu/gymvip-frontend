import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { createServer, request as httpRequest } from 'node:http';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { chromium } from 'playwright';

// This runner is driven by the backend's isolated fixture, not by production credentials.
const api=process.env.QA_API_BASE_URL,actors=JSON.parse(process.env.QA_ACTORS||'[]');
assert.ok(api&&new URL(api).hostname==='127.0.0.1'&&new URL(api).protocol==='http:');
assert.equal(new URL(api).pathname,'/');assert.equal(new URL(api).search,'');assert.equal(new URL(api).username,'');
assert.equal(actors.length,4);assert.ok(actors.every(actor=>actor.email.endsWith('@example.test')));
assert.ok(process.env.QA_PASSWORD?.startsWith('Synthetic-QA-Only-'));
const output=resolve('node_modules/.cache/gymvip-qa/authenticated-administration');
await mkdir(output,{recursive:true});
await writeFile(resolve(output,'results.json'),JSON.stringify({status:'RUNNING',cases:0}));
const target=process.env.QA_TARGET,targetEmail=process.env.QA_TARGET_EMAIL,company=process.env.QA_COMPANY,foreign=process.env.QA_FOREIGN_COMPANY;
for(const id of [target,company,foreign])assert.match(id,/^[a-f0-9-]{36}$/);
function otp(secret){
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits='';
  for(const char of secret.replace(/=+$/,''))bits+=alphabet.indexOf(char).toString(2).padStart(5,'0');
  const bytes=[];for(let i=0;i+8<=bits.length;i+=8)bytes.push(parseInt(bits.slice(i,i+8),2));
  const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
  const hash=createHmac('sha1',Buffer.from(bytes)).update(counter).digest(),offset=hash[19]&15;
  return String((hash.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,'0');
}
process.env.VITE_API_BASE_URL='';
const bundle=resolve(output,'bundle');assert.ok(bundle.startsWith(output+sep));
let browser,server;
const results=[];
async function settle(page){await page.evaluate(()=>Promise.all(document.getAnimations().filter(animation=>animation.effect?.getTiming().iterations!==Infinity).map(animation=>animation.finished.catch(()=>{}))));}
async function visibleAction(button){
  await button.scrollIntoViewIfNeeded();
  assert.ok(await button.evaluate(element=>{const b=element.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return b.width>0&&b.height>0&&b.x>=0&&b.y>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1&&element.contains(hit);}), 'The action must fit the viewport and remain unobscured');
}
try{
  // The real application, built without private env files. A loopback-only proxy keeps its public API URL relative.
  await build({root:resolve('.'),configFile:false,envDir:false,plugins:[react()],logLevel:'silent',
    define:{'import.meta.env.VITE_API_BASE_URL':'""'},build:{outDir:bundle,emptyOutDir:false,minify:false,sourcemap:false}});
  const destination=new URL(api),mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'};
  server=createServer(async(req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1:5179');
    if(url.pathname.startsWith('/api/v1/')){
      const proxy=httpRequest({hostname:'127.0.0.1',port:destination.port,path:url.pathname+url.search,method:req.method,headers:{...req.headers,host:destination.host}},upstream=>{res.writeHead(upstream.statusCode,upstream.headers);upstream.pipe(res);});
      proxy.setTimeout(25000,()=>proxy.destroy());proxy.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end();});req.pipe(proxy);return;
    }
    let path=resolve(bundle,'.'+decodeURIComponent(url.pathname));
    if(!path.startsWith(bundle+sep))path=resolve(bundle,'index.html');
    try{const bytes=await readFile(path);res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream'});res.end(bytes);}
    catch{res.writeHead(200,{'Content-Type':'text/html'});res.end(await readFile(resolve(bundle,'index.html')));}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(5179,'127.0.0.1',resolve);});const base='http://127.0.0.1:5179';
  browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
  for(const width of [390,1440])for(const actor of actors){
    const context=await browser.newContext({viewport:{width,height:1050},reducedMotion:'reduce'});
    const page=await context.newPage();page.setDefaultTimeout(25000);const errors=[],requests=[];let stage='login';
    page.on('pageerror',()=>errors.push('pageerror'));
    page.on('request',request=>{const url=new URL(request.url());if(url.pathname.startsWith('/api/v1/'))requests.push({method:request.method(),path:url.pathname});});
    await context.route('**/*',route=>[base,api].includes(new URL(route.request().url()).origin)?route.continue():route.abort('blockedbyclient'));
    try{
      await page.goto(base+'/login',{waitUntil:'domcontentloaded',timeout:60000});
      const privacy=page.getByRole('button',{name:'Rechazar opcionales',exact:true});
      await privacy.waitFor({state:'visible'});await privacy.click();
      await page.getByLabel('Correo Institucional',{exact:true}).fill(actor.email);
      await page.getByLabel('Contraseña',{exact:true}).fill(process.env.QA_PASSWORD);
      const loginResponse=page.waitForResponse(response=>response.url()===base+'/api/v1/auth/login'&&response.request().method()==='POST');
      await page.getByRole('button',{name:'Iniciar Sesión',exact:true}).click();
      let auth=await(await loginResponse).json();
      if(actor.role==='SUPER_ADMIN'){
        assert.equal(auth.mfaRequired,true);assert.ok(!auth.token);
        const verification=page.waitForResponse(response=>response.url()===base+'/api/v1/auth/mfa/verify-login');
        await page.getByLabel('Código TOTP o Código de Recuperación',{exact:true}).fill(otp(actor.secret));
        await page.getByRole('button',{name:'Verificar y Acceder',exact:true}).click();
        auth=await(await verification).json();
      }
      assert.match(auth.token,/^[^.]+\.[^.]+\.[^.]+$/);
      await page.waitForFunction(()=>!document.querySelector('#login-email')&&!document.querySelector('#login-mfa-code'));
      stage='staff';await page.goto(base+'/personal',{waitUntil:'domcontentloaded'});
      // No mock responses: these same-origin browser requests exercise CORS + Bearer authorization.
      const probe=await page.evaluate(async({api,token,company,foreign})=>{
        const headers={Authorization:'Bearer '+token};
        const me=await fetch(api+'/api/v1/auth/me',{headers,credentials:'omit'});
        const own=await fetch(api+'/api/v1/accounts?organizationId='+company,{headers,credentials:'omit'});
        const away=await fetch(api+'/api/v1/accounts?organizationId='+foreign,{headers,credentials:'omit'});
        return {me:me.status,own:own.status,foreign:away.status};
      },{api,token:auth.token,company,foreign});
      assert.equal(probe.me,200);
      if(actor.role==='SUPER_ADMIN'){
        assert.equal(probe.own,200);assert.equal(probe.foreign,200);
        await page.getByText('Selecciona una empresa para consultar su personal y los roles autorizados.',{exact:true}).waitFor();
        assert.equal(requests.filter(r=>r.method!=='GET'&&r.path.startsWith('/api/v1/accounts')).length,0);
      }else if(actor.role==='RECEPCION'){
        assert.equal(probe.own,403);assert.equal(probe.foreign,403);
        await page.getByRole('heading',{name:'Acceso Restringido por Rol',exact:true}).waitFor();
        assert.equal(await page.getByRole('button',{name:'Nuevo Colaborador',exact:true}).count(),0);
      }else{
        assert.equal(probe.own,200);assert.equal(probe.foreign,403);
        const search=page.getByRole('searchbox',{name:'Buscar colaborador',exact:true});await search.fill(targetEmail);
        const row=page.getByRole('row').filter({hasText:targetEmail});await row.waitFor();
        assert.equal(await row.count(),1);
        stage='details';await row.getByRole('button',{name:/Ver permisos efectivos/}).click();
        const details=page.getByRole('dialog');await details.waitFor();
        await details.getByRole('heading',{name:'Permisos Efectivos — '+targetEmail,exact:true}).waitFor();
        assert.match(await details.innerText(),/Roles:\s*RECEPCION/);
        await details.getByText('members.read',{exact:true}).waitFor();
        await settle(page);await visibleAction(details.getByRole('button',{name:'Cerrar',exact:true}));
        await details.getByRole('button',{name:'Cerrar',exact:true}).click();
        stage='edit-cancel';await row.getByRole('button',{name:/Editar perfil y rol/}).click();
        const dialog=page.getByRole('dialog',{name:'Editar Colaborador y Rol'});
        const prior=await dialog.getByLabel('Nombres',{exact:true}).inputValue();
        await dialog.getByLabel('Nombres',{exact:true}).fill('Cancelled synthetic edit');
        const before=requests.filter(r=>r.method==='PATCH'&&r.path==='/api/v1/accounts/'+target).length;
        await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();
        assert.equal(requests.filter(r=>r.method==='PATCH'&&r.path==='/api/v1/accounts/'+target).length,before);
        stage='edit-save';await row.getByRole('button',{name:/Editar perfil y rol/}).click();
        assert.equal(await dialog.getByLabel('Nombres',{exact:true}).inputValue(),prior);
        const updated='UI verified '+actor.role+' '+width;assert.notEqual(updated,prior);
        await dialog.getByLabel('Nombres',{exact:true}).fill(updated);
        await settle(page);await visibleAction(dialog.getByRole('button',{name:'Guardar cambios',exact:true}));
        const saved=page.waitForResponse(response=>response.url()===base+'/api/v1/accounts/'+target&&response.request().method()==='PATCH');
        await dialog.getByRole('button',{name:'Guardar cambios',exact:true}).click();assert.equal((await saved).status(),200);
        await dialog.waitFor({state:'hidden'});
        const current=await page.evaluate(async({api,token,target})=>{
          const response=await fetch(api+'/api/v1/accounts/'+target,{headers:{Authorization:'Bearer '+token},credentials:'omit'});
          const body=await response.json();return {status:response.status,firstName:body.firstName};
        },{api,token:auth.token,target});
        assert.equal(current.status,200);assert.equal(current.firstName,updated);
      }
      stage='layout';await page.evaluate(()=>Promise.all(document.getAnimations().filter(animation=>animation.effect?.getTiming().iterations!==Infinity).map(animation=>animation.finished.catch(()=>{}))));
      assert.equal(errors.length,0);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'The page must fit the viewport');
      if(width===390){
        const sidebar=page.locator('#app-sidebar');
        assert.equal(await sidebar.evaluate(element=>element.inert),true);
        await page.keyboard.press('Tab');assert.equal(await sidebar.evaluate(element=>element.contains(document.activeElement)),false);
      }
      await page.screenshot({path:resolve(output,actor.role+'-'+width+'.png'),fullPage:true});
      if(actor.role==='RECEPCION'){
        stage='revoked-session';const admin=actors.find(row=>row.role==='ADMIN_EMPRESA');
        const login=await fetch(api+'/api/v1/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:admin.email,password:process.env.QA_PASSWORD})});assert.equal(login.status,200);
        const operator=await login.json();
        const revoked=await fetch(api+'/api/v1/accounts/'+actor.id+'/revoke-sessions',{method:'POST',headers:{Authorization:'Bearer '+operator.token}});assert.equal(revoked.status,204);
        const denied=page.waitForResponse(response=>new URL(response.url()).pathname.startsWith('/api/v1/')&&response.status()===401);
        await page.reload({waitUntil:'domcontentloaded'});await denied;await page.getByLabel('Correo Institucional',{exact:true}).waitFor();
        assert.equal(await page.evaluate(()=>localStorage.getItem('gymvip_session')===null),true);
      }
      results.push({role:actor.role,width,login:'REAL_HTTP',checks:'PASS',apiMocked:false});
    }catch(error){
      // Never print response bodies, tokens, challenge values, passwords or input values.
      const frames=(error.stack||'').split('\n').filter(line=>/^\s+at .*qa-authenticated-administration\.mjs:\d+:\d+/.test(line)).slice(0,3);
      await writeFile(resolve(output,'results.json'),JSON.stringify({status:'FAIL',cases:results.length}));
      await writeFile(resolve(output,'failure.json'),JSON.stringify({role:actor.role,width,stage,errorType:error.name,completed:results.length,frames}));
      await page.screenshot({path:resolve(output,'failure.png'),fullPage:true,mask:[page.locator('input[type="password"],#login-mfa-code')]}).catch(()=>{});
      console.error('AUTHENTICATED_UI_FAILURE',actor.role,width,stage,error.name,frames.join(' '));throw new Error('Authenticated UI acceptance failed; inspect the sanitized evidence');
    }finally{await context.close();}
  }
  await writeFile(resolve(output,'results.json'),JSON.stringify({status:'PASS',cases:results.length,results},null,2));
  console.log(JSON.stringify({authenticatedScreens:results.length,failures:0,apiMocked:false,privateEnvLoaded:false}));
}finally{await browser?.close();if(server?.listening){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}}
