import test from 'node:test';
import assert from 'node:assert/strict';
import {
  listAdminOrdersApi, getAdminOrderApi, approveOrderPaymentApi, rejectOrderPaymentApi,
  markOrderReadyForPickupApi, inspectPickupTokenApi, deliverOrderByTokenApi,
} from '../src/data/remote/supplementOrderApi.js';
import {
  getSupplementStockApi, recordStockMovementApi, getStockMovementsApi, getStockAlertsApi,
  listBranchSupplementStockApi,
} from '../src/data/remote/supplementStockApi.js';
import { getBranchesApi } from '../src/data/remote/staffApi.js';
import { setOperationalRequestScope } from '../src/data/session/operationalRequestScope.js';

test('selected workspace scopes order and stock HTTP requests and preserves the queue filter', async () => {
  const original = globalThis.fetch;
  const calls = [];
  const clear = setOperationalRequestScope('root-session', { organizationId: 'company-a', branchId: 'branch-a' });
  globalThis.fetch = async (url, options) => {
    calls.push({ url: new URL(url, 'http://localhost'), options });
    return new Response(JSON.stringify([]), { status: 200 });
  };
  try {
    await listAdminOrdersApi({ status: 'PENDIENTE_PAGO', page: 0, size: 30 }, 'root-session');
    await listBranchSupplementStockApi('branch-a', 'root-session');
    await getBranchesApi('root-session', { organizationId: 'company-a' });
    for (const { url } of calls) assert.equal(url.searchParams.get('organizationId'), 'company-a');
    for (const { url } of calls.slice(0, 2)) assert.equal(url.searchParams.get('branchId'), 'branch-a');
    assert.equal(calls[0].url.searchParams.get('status'), 'PENDIENTE_PAGO');
    assert.ok(calls.every(({ options }) => options.headers.Authorization === 'Bearer root-session'));
  } finally { clear(); globalThis.fetch = original; }
});

test('late order and stock responses cannot cross a workspace change', async () => {
  const original = globalThis.fetch;
  let release;
  try {
    for (const issue of [() => listAdminOrdersApi({}, 'root-session'), () => listBranchSupplementStockApi('branch-a', 'root-session')]) {
      const clearA = setOperationalRequestScope('root-session', { organizationId: 'company-a', branchId: 'branch-a' });
      globalThis.fetch = () => new Promise(resolve => { release = resolve; });
      const pending = issue();
      const clearB = setOperationalRequestScope('root-session', { organizationId: 'company-b', branchId: 'branch-b' });
      release(new Response(JSON.stringify([]), { status: 200 }));
      await assert.rejects(pending, { name: 'AbortError' });
      clearA(); clearB();
    }
  } finally { globalThis.fetch = original; }
});

test('pedidos: recorre pago, preparación y entrega con el mismo pedido', async () => {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return { ok: true, status: 200, json: async () => ({
      id: 'order-1', paymentStatus: 'VERIFICADO', verifiedAmountPen: 12.50, financialReviewRequired: false,
    }) };
  };
  try {
    await listAdminOrdersApi('PENDIENTE', 'token');
    await getAdminOrderApi('order-1', 'token');
    await approveOrderPaymentApi('order-1', { reference: 'OP-123', verifiedAmountPen: 12.50 }, 'token');
    await markOrderReadyForPickupApi('order-1', 'token');
    await inspectPickupTokenApi('ABC/123', 'token');
    await deliverOrderByTokenApi('ABC/123', { deliveredBy: 'Ana' }, 'token');
    assert.match(calls[0].url, /orders\?status=PENDIENTE$/);
    assert.match(calls[2].url, /orders\/order-1\/approve-payment$/);
    assert.deepEqual(JSON.parse(calls[2].options.body), { reference: 'OP-123', verifiedAmountPen: 12.50 });
    assert.match(calls[3].url, /orders\/order-1\/ready-for-pickup$/);
    assert.match(calls[4].url, /pickup\/ABC%2F123$/);
    assert.match(calls[5].url, /pickup\/ABC%2F123\/deliver$/);
    assert.deepEqual(JSON.parse(calls[5].options.body), { deliveredBy: 'Ana' });
    assert.ok(calls.every(({ options }) => options.headers.Authorization === 'Bearer token'));
  } finally { globalThis.fetch = original; }
});

test('pedidos: HTTP 200 sin confirmación del importe o con revisión sigue siendo incierto', async () => {
  const original = globalThis.fetch;
  let calls = 0;
  try {
    for (const body of [
      { id: 'order-1' },
      { id: 'order-1', paymentStatus: 'PENDIENTE', verifiedAmountPen: 12.50 },
      { id: 'order-1', paymentStatus: 'VERIFICADO', verifiedAmountPen: 11 },
      { id: 'order-1', paymentStatus: 'VERIFICADO', verifiedAmountPen: 12.50, financialReviewRequired: true },
    ]) {
      globalThis.fetch = async () => { calls++; return { ok: true, status: 200, json: async () => body }; };
      await assert.rejects(approveOrderPaymentApi('order-1', { reference: 'OP-123', verifiedAmountPen: 12.50 }, 'token'),
        error => error.uncertain === true);
    }
    assert.equal(calls, 4, 'No debe reintentar automáticamente una aprobación incierta');
  } finally { globalThis.fetch = original; }
});

test('pedidos: el rechazo de comprobante y el error de entrega se comunican', async () => {
  const original = globalThis.fetch;
  let call;
  globalThis.fetch = async (url, options) => {
    call = { url, options };
    return { ok: false, status: 409, json: async () => ({ message: 'Pedido ya entregado' }) };
  };
  try {
    await assert.rejects(rejectOrderPaymentApi('order-1', { reason: 'Comprobante ilegible' }, 'token'), /Pedido ya entregado/);
    assert.deepEqual(JSON.parse(call.options.body), { reason: 'Comprobante ilegible' });
    await assert.rejects(deliverOrderByTokenApi('ticket', {}, 'token'), /Pedido ya entregado/);
  } finally { globalThis.fetch = original; }
});

test('stock: consulta disponibilidad, registra movimiento y recupera kardex y alertas', async () => {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    const summary = { supplementId: 'supp-1', name: 'Proteína QA', currentStock: 8 };
    const path = new URL(url, 'http://localhost').pathname;
    return { ok: true, status: 200, json: async () => path.endsWith('/stock') ? summary : path.endsWith('/alerts') ? [summary] : { stock: 8 } };
  };
  try {
    await getSupplementStockApi('supp-1', 'token');
    await recordStockMovementApi('supp-1', { movementType: 'SALIDA', quantity: 2 }, 'token');
    await getStockMovementsApi('supp-1', 10, 'token');
    await getStockAlertsApi('token');
    assert.deepEqual(calls.map(({ url }) => new URL(url, 'http://localhost').pathname), [
      '/api/v1/supplements/supp-1/stock', '/api/v1/supplements/supp-1/stock/movement',
      '/api/v1/supplements/supp-1/stock/movements', '/api/v1/supplements/stock/alerts',
    ]);
    assert.equal(new URL(calls[2].url, 'http://localhost').searchParams.get('limit'), '10');
    assert.deepEqual(JSON.parse(calls[1].options.body), { movementType: 'SALIDA', quantity: 2 });
  } finally { globalThis.fetch = original; }
});

test('stock: un movimiento rechazado no se presenta como confirmado', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, status: 409, json: async () => ({ message: 'Stock insuficiente' }) });
  try { await assert.rejects(recordStockMovementApi('supp-1', { movementType: 'SALIDA', quantity: 20 }, 'token'), /Stock insuficiente/); }
  finally { globalThis.fetch = original; }
});

test('pedidos: conserva el contexto de empresa y sede al consultar', async () => {
  const original = globalThis.fetch;
  let requested;
  globalThis.fetch = async url => {
    requested = new URL(url, 'http://localhost');
    return { ok: true, status: 200, json: async () => ({ content: [] }) };
  };
  try {
    await listAdminOrdersApi({ organizationId: 'company-2', branchId: 'branch-3', page: 0, size: 5 }, 'token');
    assert.equal(requested.searchParams.get('organizationId'), 'company-2');
    assert.equal(requested.searchParams.get('branchId'), 'branch-3');
  } finally { globalThis.fetch = original; }
});
