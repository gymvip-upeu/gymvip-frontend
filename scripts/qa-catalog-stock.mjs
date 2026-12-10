import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { chromium } from 'playwright';

// Synthetic UI acceptance only. Never attaches to a user browser or external service.
const output=resolve('node_modules/.cache/gymvip-qa/catalog-stock');
await mkdir(output,{recursive:true});const results=[];
await writeFile(resolve(output,'results.json'),JSON.stringify({status:'RUNNING',cases:[]}));
let server,browser;
async function bounded(promise){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Stock request did not settle')),20000);})]);}finally{clearTimeout(timer);}}
try {
 let base=process.env.QA_BASE_URL;
 if(!base){
  const bundle=resolve('node_modules/.cache/gymvip-azure/package/dist');
  await readFile(resolve(bundle,'index.html'));
  const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml'};
  server=createServer(async(req,res)=>{try{
   const path=new URL(req.url,'http://127.0.0.1').pathname;
   if(path.startsWith('/api/')){res.writeHead(502);res.end();return;}
   let file=resolve(bundle,'.'+decodeURIComponent(path));assert.ok(file.startsWith(bundle+sep));
   let data;try{data=await readFile(file);}catch{file=resolve(bundle,'index.html');data=await readFile(file);}
   res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(data);
  }catch{res.writeHead(404);res.end();}});
  await new Promise((done,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',done);});base='http://127.0.0.1:'+server.address().port;
 }
 assert.equal(new URL(base).origin,base);assert.equal(new URL(base).protocol,'http:');assert.ok(['127.0.0.1','localhost'].includes(new URL(base).hostname));
 const company='11111111-1111-4111-8111-111111111111';
 const branch='22222222-2222-4222-8222-111111111111',other='22222222-2222-4222-8222-222222222222';
 const products=[31,0].map((stock,i)=>({id:'33333333-3333-4333-8333-'+String(i+1).padStart(12,'0'),name:i?'Creatina QA':'Proteína QA',brand:'Marca QA',category:'PROTEINA',pricePen:14,presentation:'Bolsa',availability:stock?'DISPONIBLE':'AGOTADO',published:true,version:1,images:[]}));
 browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 const scenarios=process.env.QA_STOCK_CASE?[process.env.QA_STOCK_CASE]:['quantities','failure','corrupt','permission','branch-race'];
 assert.ok(scenarios.every(s=>['quantities','failure','corrupt','permission','branch-race'].includes(s)));
 for(const width of [390,1440])for(const scenario of scenarios){
  const context=await browser.newContext({viewport:{width,height:1050},reducedMotion:'reduce',serviceWorkers:'block'});
  const page=await context.newPage();page.setDefaultTimeout(20000);
  const user={id:'operator',email:'operator@example.test',roles:['ADMIN_EMPRESA'],organizationId:company,primaryBranchId:branch,...(scenario==='permission'?{permissions:[]}:{} )};
  const requests=[],errors=[],oldCompletions=[],oldSettlers=new Map();let releaseOld,oldStarted;let unavailable=true;
  const oldReleased=new Promise(done=>{releaseOld=done;});
  const oldCaptured=new Promise(done=>{oldStarted=done;});
  for(const event of ['requestfinished','requestfailed'])page.on(event,request=>oldSettlers.get(request)?.());
  page.on('pageerror',()=>errors.push('pageerror'));
  await context.addInitScript(user=>localStorage.setItem('gymvip_session',JSON.stringify({token:'synthetic-stock-session',user,lastActivity:Date.now()})),user);
  await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.fallback():route.abort());
  await context.route('**/api/v1/**',async route=>{
   const request=route.request(),url=new URL(request.url());requests.push({method:request.method(),path:url.pathname,branch:url.searchParams.get('branchId')});
   let data=[];
   if(url.pathname==='/api/v1/auth/me')data=user;
   else if(url.pathname.endsWith('/preferences'))data={};
   else if(url.pathname.endsWith('/branches'))data=[branch,other].map((id,i)=>({id,organizationId:company,name:i?'Sede B QA':'Sede A QA',code:'SEDE-'+i,status:'ACTIVO',capacity:100}));
   else if(url.pathname==='/api/v1/catalog/supplements')data={content:products,totalElements:2,totalPages:1,number:0,size:12};
   else if(url.pathname==='/api/v1/catalog/products')data=products;
   else if(url.pathname==='/api/v1/supplements/stock'){
    if(scenario==='failure'&&unavailable)return route.fulfill({status:503,json:{message:'Stock temporalmente no disponible'}});
    if(scenario==='branch-race'&&url.searchParams.get('branchId')===branch){
     oldCompletions.push(new Promise(done=>oldSettlers.set(request,done)));oldStarted();await oldReleased;
    }
    data=products.map((p,i)=>({supplementId:p.id,name:p.name,brand:p.brand,presentation:p.presentation,currentStock:scenario==='corrupt'?-1:i?0:url.searchParams.get('branchId')===other?4:31,minStock:2,isLowStock:false,isOutOfStock:i===1,availability:p.availability}));
   }
   await route.fulfill({json:data});
  });
  try{
   await page.goto(base+'/suplementos',{waitUntil:'domcontentloaded'});
   const privacy=page.getByRole('button',{name:'Rechazar opcionales',exact:true});if(await privacy.count())await privacy.click();
   const row=page.getByRole('row').filter({hasText:'Proteína QA'});await row.waitFor({state:'visible'});
   const quantity=row.getByRole('cell').nth(6);
   if(scenario==='quantities'){
    await quantity.getByText('31',{exact:true}).waitFor();
    assert.equal(await row.getByRole('cell').nth(7).innerText(),'Sede A QA');
    assert.equal(await page.getByRole('row').filter({hasText:'Creatina QA'}).getByRole('cell').nth(6).innerText(),'0');
   }else if(['failure','corrupt'].includes(scenario)){
    await page.getByText('No pudimos consultar las cantidades de esta sede. El catálogo sigue disponible.',{exact:true}).waitFor();
    assert.equal(await page.getByText('Esta sede todavía no tiene suplementos.',{exact:true}).count(),0,'A stock query failure must not become an empty inventory');
    assert.equal(await quantity.innerText(),'—');assert.equal(await row.getByRole('cell').nth(5).innerText(),'S/ 14.00');
    assert.equal(await page.getByRole('button',{name:'Reintentar cantidades',exact:true}).count(),1);
    if(scenario==='corrupt'){
     await page.getByText('No pudimos consultar el stock de esta sede. Reintenta la consulta.',{exact:true}).waitFor();
     assert.equal(await page.getByRole('combobox',{name:'Suplemento',exact:true}).count(),0,'Invalid quantities must not enter the stock form');
    }
    if(scenario==='failure'){
     unavailable=false;await page.getByRole('button',{name:'Reintentar cantidades',exact:true}).click();
     await quantity.getByText('31',{exact:true}).waitFor();
     await page.getByText('No pudimos consultar el stock de esta sede. Reintenta la consulta.',{exact:true}).waitFor({state:'hidden'});
    }
   }else if(scenario==='permission'){
    assert.equal(await quantity.innerText(),'—');assert.equal(requests.filter(r=>r.path==='/api/v1/supplements/stock').length,0);
   }else{
    await bounded(oldCaptured);await quantity.getByText('Consultando…',{exact:true}).waitFor();
    const selector=page.getByRole('combobox',{name:'Sede del catálogo',exact:true});await selector.click();
    await page.getByRole('option',{name:'Sede B QA',exact:true}).click();
    const newRow=page.getByRole('row').filter({hasText:'Proteína QA'});
    await newRow.getByRole('cell').nth(6).getByText('4',{exact:true}).waitFor();
    releaseOld();await bounded(Promise.all(oldCompletions));await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    assert.equal(await newRow.getByRole('cell').nth(6).innerText(),'4');
    assert.equal(await newRow.getByRole('cell').nth(7).innerText(),'Sede B QA');
    assert.ok(requests.some(r=>r.path==='/api/v1/supplements/stock'&&r.branch===other));
   }
   assert.equal(errors.length,0);assert.ok(requests.every(r=>r.method==='GET'));
   await page.screenshot({path:resolve(output,scenario+'-'+width+'.png'),fullPage:false});results.push({scenario,width,status:'PASS'});
  }finally{releaseOld();await context.close();}
 }
 await writeFile(resolve(output,'results.json'),JSON.stringify({status:'PASS',cases:results},null,2));console.log(JSON.stringify({status:'PASS',cases:results.length,mode:'synthetic-http-ui'}));
}catch(error){await writeFile(resolve(output,'results.json'),JSON.stringify({status:'FAIL',cases:results,reason:error.message},null,2));throw error;}
finally{await browser?.close();if(server)await new Promise(done=>server.close(done));}
