import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
const base=process.env.QA_BASE_URL||'http://127.0.0.1:5176', out='node_modules/.cache/gymvip-qa/theme-evidence';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
const results=[];
const lum=c=>{const v=c.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;});return v[0]*.2126+v[1]*.7152+v[2]*.0722;};
const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
try {
for(const width of (process.env.QA_THEME_WIDTHS?.split(',').map(Number)||[1440,390])){
 const ctx=await browser.newContext({viewport:{width,height:1000}}),page=await ctx.newPage(),errors=[];
 page.setDefaultNavigationTimeout(120000);page.setDefaultTimeout(30000);
 page.on('pageerror',e=>errors.push(e.message));
 const user={id:'qa-theme',email:'theme@example.test',firstName:'María Elena',lastName:'Administradora',roles:['ADMIN_EMPRESA'],organizationId:'org-qa',branchId:'branch-qa',mfaEnabled:true};
 await ctx.addInitScript(user=>{if(!localStorage.getItem('gymvip_session'))localStorage.setItem('gymvip_session',JSON.stringify({token:'qa-theme',user,lastActivity:Date.now()}));},user);
 await page.route('**/*ingest*',r=>r.fulfill({json:{}}));
 await page.route('**/api/v1/**',r=>r.fulfill({json:new URL(r.request().url()).pathname.endsWith('/auth/me')?user:[]}));
 await page.goto(base+'/mi-perfil');
 const reject=page.getByRole('button',{name:'Rechazar opcionales',exact:true});if(await reject.isVisible())await reject.click();
 await page.getByRole('heading',{name:'Mi Perfil Personal y Seguridad',exact:true}).waitFor();
 const open=()=>page.getByRole('button',{name:'Ajustes de apariencia',exact:true}).click();
 await open();
 const panel=page.getByRole('dialog',{name:'Panel de Ajustes de Apariencia y Accesibilidad'});
 const choose=async(name,theme)=>{await panel.getByRole('button',{name,exact:true}).click();await page.waitForFunction(t=>document.documentElement.dataset.colorMode===t,theme);};
 console.log('Checking theme width '+width);await page.screenshot({path:out+'/before-'+width+'.png',fullPage:true});console.log(await panel.boundingBox());
 await choose('Azul móvil Paleta de la app','mobile');
 await page.waitForFunction(()=>document.documentElement.dataset.theme==='mobile');await page.waitForTimeout(450);
 const pairs=await page.evaluate(()=>{
 const r=getComputedStyle(document.documentElement),b=getComputedStyle(document.body),a=getComputedStyle(document.querySelector('.appearance-dropdown-footer .btn-primary'));
 return {background:r.getPropertyValue('--color-bg').trim(),surface:r.getPropertyValue('--color-surface-panel').trim(),primary:r.getPropertyValue('--color-action-primary').trim(),bodyText:b.color,bodyBackground:b.backgroundColor,actionText:a.color,actionBackground:a.backgroundColor,selectorText:getComputedStyle(document.querySelector('.appearance-dropdown-panel [aria-pressed="true"].MuiButton-root span:last-child')).color,selectorBackground:getComputedStyle(document.querySelector('.appearance-dropdown-panel [aria-pressed="true"].MuiButton-root')).backgroundColor,overflow:document.documentElement.scrollWidth>innerWidth};
 });
 const selectorColors=await panel.getByText('Paleta de la app',{exact:true}).evaluate(el=>({selectorText:getComputedStyle(el).color,selectorBackground:getComputedStyle(el.closest('button')).backgroundColor}));Object.assign(pairs,selectorColors);
 const footerUncovered=await page.locator('.appearance-dropdown-footer .btn-primary').evaluate(button=>{const r=button.getBoundingClientRect();return [r.top+4,r.bottom-4].every(y=>document.elementFromPoint(r.x+r.width/2,y)?.closest('button')===button);});
 assert.equal(footerUncovered,true,'acción Listo no debe quedar tapada por controles flotantes');
 assert.equal(pairs.background,'#0B1320');assert.equal(pairs.surface,'#142033');assert.equal(pairs.primary,'#008DDA');assert.equal(pairs.overflow,false);
 const selectorContrast=contrast(pairs.selectorText,pairs.selectorBackground);assert.ok(selectorContrast>=4.5,'descripción de tema AA: '+selectorContrast);
 const actionContrast=contrast(pairs.actionText,pairs.actionBackground),bodyContrast=contrast(pairs.bodyText,pairs.bodyBackground);
 assert.ok(actionContrast>=4.5,'acción AA: '+actionContrast);assert.ok(bodyContrast>=4.5,'texto AA: '+bodyContrast);
 await page.screenshot({path:out+'/mobile-'+width+'-appearance.png',fullPage:true});await panel.getByRole('button',{name:'Listo',exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Ajustes de apariencia',exact:true}).evaluate(b=>document.activeElement===b),true);
 if(width===390){assert.equal(await page.locator('.app-sidebar').evaluate(b=>b.inert&&b.getAttribute('aria-hidden')==='true'),true);for(let i=0;i<12;i++){await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>Boolean(document.activeElement.closest('.app-sidebar'))),false);}}
 await page.screenshot({path:out+'/mobile-'+width+'-profile.png',fullPage:true});
 await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.theme==='mobile');await open();
 const key='gymvip_ui_preferences_theme@example.test';
 assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).theme,key),'mobile');
 for(const [label,theme] of [['Claro Luminoso','light'],['Oscuro suave Pizarra y oro','soft'],['Sistema Del SO','system']])await choose(label,theme);
 await page.emulateMedia({colorScheme:'light'});await page.waitForFunction(()=>document.documentElement.dataset.theme==='light');
 await page.emulateMedia({colorScheme:'dark'});await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
 await choose('Azul móvil Paleta de la app','mobile');
 await panel.getByRole('button',{name:'Alto contraste Bordes reforzados',exact:true}).click();await page.waitForFunction(()=>document.documentElement.dataset.contrast==='high');
 assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim()),'#000000');
 await panel.getByRole('button',{name:'Restaurar valores',exact:true}).click();await page.waitForFunction(()=>document.documentElement.dataset.theme==='soft');
 assert.equal(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--color-bg')),'');
 assert.deepEqual(errors,[]);results.push({width,preferencePersistence:true,legacyModes:true,systemChange:true,highContrast:true,reset:true,footerUncovered,selectorContrast,actionContrast,bodyContrast,...pairs});await ctx.close();
}
await writeFile(out+'/results.json',JSON.stringify({mockedApi:true,results},null,2));console.log(JSON.stringify({mockedApi:true,passed:results.length,results},null,2));
}finally{await browser.close();}
