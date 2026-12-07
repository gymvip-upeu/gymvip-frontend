import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = new URL(process.env.QA_BASE_URL || 'http://127.0.0.1:5175');
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname));
const organizationId = 'e1111111-1111-4111-8111-111111111111';
const branchId = 'e2222222-2222-4222-8222-222222222222';
const user = { id:'company-qa', roles:['ADMIN_EMPRESA'], email:'operador@example.test', organizationId, branchId, mfaEnabled:true };
const output = 'node_modules/.cache/gymvip-qa/enterprise';
await mkdir(output, { recursive:true });
const browser = await chromium.launch({ headless:true, ...(process.platform === 'win32' ? { channel:'msedge' } : {}) });
try {
  for (const width of [390,1440]) {
    const context = await browser.newContext({ viewport:{ width, height:970 }, reducedMotion:'reduce' });
    const calls = [];
    const rows = [{ id:branchId, organizationId, name:'Central QA', code:'central', status:'ACTIVO' }];
    const errors = [];
    const candidate = { accountId:'manager-qa', name:'Gerente QA', email:'gerente@example.test' };
    let manager = null;
    let revision = 0;
    let simulateConflict = true;
    let simulateReadFailure = false;
    let managerWrites = 0;
    try {
      await context.addInitScript(actor => localStorage.setItem('gymvip_session',JSON.stringify({token:'qa-company',user:actor,lastActivity:Date.now()})),user);
      await context.route('**/*',route=>new URL(route.request().url()).origin===base.origin?route.fallback():route.abort());
      await context.route('**/api/v1/**', async route => {
        const request = route.request();
        const {pathname} = new URL(request.url());
        let body = [], status = 200;
        if (pathname.endsWith('/auth/me')) body = user;
        else if (pathname.endsWith('/preferences')) body = {};
        else if (pathname === '/api/v1/enterprise/branches') {
          if (request.method() === 'POST') {
            const data = request.postDataJSON();
            calls.push(data);
            body = { ...data, id:'sede-qa', code:data.code?.trim().toLowerCase(), status:'ACTIVO' };
            rows.push(body);
            status = 201;
          } else body = rows;
        } else if (pathname === '/api/v1/enterprise/ops/assets' && request.method() === 'POST') {
          calls.push(request.postDataJSON());
          body = { id:'equipo-qa', assetCode:'ACT-GENERADO' };
          status = 201;
        } else if (pathname === `/api/v1/enterprise/branches/${branchId}/manager`) {
          assert.equal(new URL(request.url()).searchParams.get('organizationId'),organizationId);
          if (request.method() === 'GET' && simulateReadFailure) {
            simulateReadFailure = false;
            await route.fulfill({ status:503, json:{ code:'SERVICE_UNAVAILABLE' } });
            return;
          }
          if (request.method() === 'PUT') {
            managerWrites++;
            assert.deepEqual(request.postDataJSON(), { managerAccountId:candidate.accountId, expectedRevision:revision });
            if (simulateConflict) {
              simulateConflict = false;
              revision++;
              await route.fulfill({ status:409, json:{ code:'RESOURCE_CONFLICT' } });
              return;
            }
            manager = candidate;
            revision++;
          }
          body = { organizationId, branchId, status:manager ? 'ASSIGNED' : 'PENDING', manager, revision, candidates:[candidate] };
        }
        await route.fulfill({status,json:body});
      });
      const page = await context.newPage();
      page.setDefaultTimeout(25_000);
      page.on('pageerror',err=>errors.push(err.message));
      await page.goto(new URL('/empresas',base).href);
      await page.getByRole('button',{name:'Rechazar opcionales',exact:true}).click();
      await page.getByRole('button',{name:'Nueva Sede',exact:true}).click();
      assert.equal(await page.getByRole('textbox',{name:'Código de sede',exact:true}).count(),1);
      const assignedCode = await page.getByRole('textbox',{name:'Código de sede',exact:true}).inputValue();
      assert.match(assignedCode,/^se-[2-9a-hj-np-z]{6}$/);
      assert.equal(await page.getByRole('textbox',{name:'Código de sede',exact:true}).getAttribute('readonly'),'');
      await page.getByLabel('Nombre de sede').fill('Sede QA');
      const choose = async (label,value) => {
        await page.getByRole('combobox',{name:label,exact:true}).click();
        await page.getByRole('option',{name:value,exact:true}).click();
      };
      await choose('Departamento','Lima');
      await choose('Ciudad / provincia','Lima');
      await choose('Distrito','Los Olivos');
      await choose('Días de atención','Lunes a sábado');
      await choose('Apertura','06:00');
      await choose('Cierre','22:00');
      await page.getByLabel('Dirección').fill('Dirección QA');
      const capacity = page.getByRole('textbox',{name:'Aforo máximo',exact:true});
      await capacity.fill('2e3');
      assert.equal(await capacity.inputValue(),'150');
      await capacity.fill('0');
      await page.getByRole('button',{name:'Crear Sede',exact:true}).click();
      await page.getByText('El aforo debe ser un número entero entre 1 y 100 000 personas.',{exact:true}).waitFor();
      assert.equal(calls.length,0);
      await capacity.fill('250');
      await page.evaluate(()=>window.scrollTo(0,0));
      await page.evaluate(()=>Promise.all(document.getAnimations().filter(animation=>animation.effect?.getTiming().iterations!==Infinity).map(animation=>animation.finished.catch(()=>{}))));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await page.screenshot({path:`${output}/branch-form-${width}.png`,fullPage:true});
      await page.getByRole('button',{name:'Crear Sede',exact:true}).click();
      await page.getByText(`Sede «Sede QA» registrada con código ${assignedCode}. Puedes publicarla después de revisar sus datos.`,{exact:true}).waitFor();
      assert.equal(calls[0].organizationId,organizationId);
      assert.equal(calls[0].code,assignedCode);
      assert.equal(calls[0].capacity,250);
      assert.equal(calls[0].city,'Lima');
      assert.equal(calls[0].district,'Los Olivos');
      assert.equal(calls[0].scheduleSummary,'Lun–Sáb 06:00–22:00');

      await page.getByRole('button',{name:'Gerente de Central QA',exact:true}).click();
      const managerDialog = page.getByRole('dialog',{name:'Gerente de sede',exact:true});
      const chooseManager = async () => {
        await managerDialog.getByRole('combobox',{name:'Asignar gerente',exact:true}).click();
        await page.getByRole('option',{name:'Gerente QA · gerente@example.test',exact:true}).click();
      };
      await managerDialog.getByText('Pendiente de asignación',{exact:true}).waitFor();
      await chooseManager();
      simulateReadFailure = true;
      await managerDialog.getByRole('button',{name:'Actualizar',exact:true}).click();
      await managerDialog.getByText('No se pudo consultar el gerente de la sede.',{exact:true}).waitFor();
      assert.equal(await managerDialog.getByRole('button',{name:'Guardar asignación',exact:true}).isEnabled(),false);
      await managerDialog.getByRole('button',{name:'Actualizar',exact:true}).click();
      await chooseManager();
      await managerDialog.getByRole('button',{name:'Guardar asignación',exact:true}).click();
      await managerDialog.getByText(/La asignación o la elegibilidad cambió/).waitFor();
      assert.equal(await managerDialog.getByRole('button',{name:'Guardar asignación',exact:true}).isEnabled(),false);
      await managerDialog.getByRole('button',{name:'Actualizar',exact:true}).click();
      await chooseManager();
      await managerDialog.getByRole('button',{name:'Guardar asignación',exact:true}).click();
      await managerDialog.getByText('Asignación guardada.',{exact:true}).waitFor();
      assert.equal(managerWrites, 2);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await page.screenshot({path:`${output}/manager-${width}.png`,fullPage:true});
      await managerDialog.getByRole('button',{name:'Cerrar',exact:true}).click();

      await page.goto(new URL('/inventario',base).href);
      await page.getByRole('tab',{name:/Activos y Máquinas/}).click();
      assert.equal(await page.getByLabel('Código externo (opcional)').inputValue(),'');
      await page.getByLabel('Nombre del equipo').fill('Banco QA');
      await page.getByRole('button',{name:'Registrar Equipo',exact:true}).click();
      await page.getByText('Equipo ACT-GENERADO registrado.',{exact:true}).waitFor();
      assert.equal(calls[1].branchId,branchId);
      assert.equal('assetCode' in calls[1],false);
      assert.deepEqual(errors,[]);
      console.log(`Códigos y gerente a ${width}px: sede, equipo, conflicto y revalidación, API simulada.`);
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
