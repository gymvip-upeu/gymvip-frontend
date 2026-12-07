import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const base = process.env.QA_BASE_URL || 'http://127.0.0.1:5175';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const out = 'node_modules/.cache/gymvip-qa/privacy';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });
try {
  for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1440, 920]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    await page.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.continue() : route.abort());
    await page.goto(base, { waitUntil: 'networkidle' });
    const banner = page.getByRole('region', { name: 'Preferencias de privacidad' });
    assert.ok(await banner.isVisible());
    assert.equal(await page.getByRole('dialog', { name: 'Cookies, almacenamiento y permisos' }).count(), 0);
    const bounds = await banner.boundingBox();
    assert.ok(bounds.height <= height / 4 + 1);
    assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= height + 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.getByLabel('Correo Institucional', { exact: true }).fill('qa@example.test');
    await page.getByRole('button', { name: 'Configurar', exact: true }).click();
    await page.getByRole('dialog', { name: 'Cookies, almacenamiento y permisos' }).waitFor();
    const optional = page.getByRole('switch', { name: 'Telemetría y reproducción enmascarada (opcional)' });
    await optional.check();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog', { name: 'Cookies, almacenamiento y permisos' }).waitFor({ state: 'hidden' });
    assert.ok(await page.getByRole('button', { name: 'Configurar', exact: true }).evaluate(el => document.activeElement === el));
    await page.getByRole('button', { name: 'Configurar', exact: true }).click();
    assert.equal(await optional.isChecked(), false);
    await page.getByRole('button', { name: 'Rechazar opcionales', exact: true }).last().click();
    await page.getByRole('dialog', { name: 'Cookies, almacenamiento y permisos' }).waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: 'Privacidad y permisos', exact: true }).waitFor();
    assert.ok(await page.getByRole('button', { name: 'Privacidad y permisos', exact: true }).evaluate(el => document.activeElement === el));
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(await page.getByRole('region', { name: 'Preferencias de privacidad' }).count(), 0);
    await page.getByRole('button', { name: 'Privacidad y permisos', exact: true }).click();
    assert.equal(await optional.isChecked(), false);
    await page.keyboard.press('Escape');
    await page.getByRole('dialog', { name: 'Cookies, almacenamiento y permisos' }).waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: 'Privacidad y permisos', exact: true }).click();
    await page.getByRole('button', { name: 'Aceptar opcionales', exact: true }).click();
    await page.getByRole('dialog', { name: 'Cookies, almacenamiento y permisos' }).waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('gymvip_browser_consent')).telemetry), true);
    await page.getByRole('button', { name: 'Privacidad y permisos', exact: true }).click();
    await page.getByRole('button', { name: 'Rechazar opcionales', exact: true }).click();
    await page.getByRole('dialog', { name: 'Cookies, almacenamiento y permisos' }).waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('gymvip_browser_consent')).telemetry), false);
    await page.screenshot({ path: out + '/privacy-' + width + '.png' });
    console.log(JSON.stringify({ width, height, passed: true }));
    await page.close();
  }
} finally { await browser.close(); }

