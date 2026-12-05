import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

// Exercise the real app with this config module and injected Vite flags.
// API responses are intercepted; this does not verify a deployed origin or CORS.
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5176';
const out='node_modules/.cache/gymvip-qa/deployment-urls';
const source=await readFile(new URL('../src/data/config/environment.js',import.meta.url),'utf8');
await mkdir(out,{recursive:true});
const scenarios=[
 {id:'production-https-prefix',env:{DEV:false,VITE_API_BASE_URL:'https://api.example.test/gateway/api/v1/',VITE_PUBLIC_SITE_URL:'https://portal.example.test/base/'},api:'https://api.example.test/gateway/api/v1/auth/me',directory:'https://portal.example.test/base/gimnasios/'},
 {id:'production-root-proxy',env:{DEV:false,VITE_API_BASE_URL:'/',VITE_PUBLIC_SITE_URL:'https://portal.example.test'},api:base+'/api/v1/auth/me',directory:'https://portal.example.test/gimnasios/'},
 {id:'development-loopback',env:{DEV:true,VITE_API_BASE_URL:'http://127.0.0.1:8081/api/v1/',VITE_PUBLIC_SITE_URL:'http://localhost:5173/portal/'},api:'http://127.0.0.1:8081/api/v1/auth/me',directory:'http://localhost:5173/portal/gimnasios/'},
 {id:'production-rejects-http-api',env:{DEV:false,VITE_API_BASE_URL:'http://api.example.test'},reject:true},
 {id:'production-rejects-http-loopback',env:{DEV:false,VITE_API_BASE_URL:'http://localhost:8081'},reject:true},
 {id:'production-rejects-script-portal',env:{DEV:false,VITE_PUBLIC_SITE_URL:'javascript:alert(1)'},reject:true},
 {id:'development-rejects-portal-userinfo',env:{DEV:true,VITE_PUBLIC_SITE_URL:'https://private:password@example.test'},reject:true},
 {id:'string-dev-does-not-enable-http',env:{DEV:'true',MODE:'development',VITE_API_BASE_URL:'http://localhost:8081'},reject:true},
];
const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})}), results=[];
try {
 for(const scenario of scenarios.filter(item=>!process.env.QA_DEPLOYMENT_IDS||process.env.QA_DEPLOYMENT_IDS.split(',').includes(item.id))){
  console.log('Checking '+scenario.id);
  const ctx=await browser.newContext({viewport:{width:1440,height:1000}}), page=await ctx.newPage(), requests=[], errors=[];
  page.setDefaultTimeout(30000);page.setDefaultNavigationTimeout(120000);
  page.on('pageerror',error=>errors.push(error.message));
  let moduleIntercepted=0;
  const user={id:'qa-deployment',email:'deployment@example.test',firstName:'Prueba',roles:['CLIENTE'],directoryOnly:true,mfaEnabled:true};
  await ctx.addInitScript(user=>localStorage.setItem('gymvip_session',JSON.stringify({token:'qa-deployment-fixture',user,lastActivity:Date.now()})),user);
  await page.route('**/src/data/config/environment.js*',route=>{moduleIntercepted++;return route.fulfill({contentType:'text/javascript',body:'const __deploymentEnv = '+JSON.stringify(scenario.env)+';\n'+source.replaceAll('import.meta.env','__deploymentEnv')});});
  await page.route('**/*ingest*',route=>route.fulfill({json:{}}));
  await page.route('**/api/v1/**',route=>{requests.push({url:route.request().url(),bearer:route.request().headers().authorization==='Bearer qa-deployment-fixture'});return route.fulfill({json:user});});
  try {
   const expectedResponse=!scenario.reject?page.waitForResponse(response=>response.url()===scenario.api&&response.request().headers().authorization==='Bearer qa-deployment-fixture'):null;
   const rejection=scenario.reject?page.waitForEvent('pageerror',{predicate:error=>/configuraci/i.test(error.message)}):null;
   await page.goto(base+'/mi-perfil');
   if(scenario.reject){
    await rejection;
    assert.equal(requests.length,0,'una configuración rechazada no envía Bearer ni consulta la API');
    assert.equal(await page.getByRole('link',{name:'Abrir directorio',exact:true}).count(),0);
    assert.ok(errors.every(error=>!error.includes('private')&&!error.includes('password')));
    results.push({id:scenario.id,rejectedBeforeRequests:true,noUnsafeDirectoryLink:true});
   }else{
    await page.getByRole('button',{name:'Rechazar opcionales',exact:true}).click();
    await expectedResponse;
    await page.getByRole('heading',{name:'Explora gimnasios',exact:true}).waitFor();
    assert.equal(await page.getByRole('link',{name:'Abrir directorio',exact:true}).getAttribute('href'),scenario.directory);
    assert.ok(requests.some(request=>request.url===scenario.api&&request.bearer));
    assert.deepEqual(errors,[]);
    results.push({id:scenario.id,expectedApiAndBearer:true,expectedDirectory:true});
   }
  }catch(error){
   await page.screenshot({path:out+'/'+scenario.id+'-failure.png',fullPage:true});
   await writeFile(out+'/'+scenario.id+'-failure.json',JSON.stringify({moduleIntercepted,errors,requests,body:await page.locator('body').innerText()},null,2));
   throw error;
  }finally{await ctx.close();}
 }
 await writeFile(out+'/results.json',JSON.stringify({mockedApi:true,injectedViteConfiguration:true,results},null,2));
 console.log(JSON.stringify({status:'APROBADO',mockedApi:true,injectedViteConfiguration:true,cases:results.length}));
}finally{await browser.close();}
