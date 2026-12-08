import { cashScope, isCashId, cashPendingKey } from './cashRegister.js';
import { hasControlCharacters } from './inputText.js';
export const RECONCILIATION_STATES = Object.freeze({ ALL: 'Todos', PENDING: 'Pendiente de pago o verificación', RECORDED: 'Pago registrado', REFUNDED: 'Pago devuelto y cierre registrado', REVIEW: 'Requiere revisión', UNRECORDED: 'Verificado sin registro común', UNCLASSIFIED: 'Histórico sin clasificar', UNPAID_FINAL: 'Finalizado sin pago' });
export const PAYMENT_PROOFS = Object.freeze({ COUNTER_CONFIRMED: 'Efectivo confirmado por personal', STAFF_REVIEWED: 'Evidencia revisada por personal', PROVIDER_VERIFIED: 'Verificado por proveedor' });
const date = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
export function reconciliationQuery(value) {
  const query = String(value.query || '').trim().toUpperCase();
  if (!date(value.from) || !date(value.until) || value.from < '1900-01-01' || value.until > '2100-12-31' || value.until < value.from || (Date.parse(value.until) - Date.parse(value.from)) / 86400000 > 92
      || !Object.hasOwn(RECONCILIATION_STATES, value.state) || !['ALL', 'APP', 'POS'].includes(value.source) || !/^[A-Z0-9-]{0,40}$/.test(query)
      || !Number.isSafeInteger(value.page) || value.page < 0 || value.page > 5000 || !Number.isSafeInteger(value.size) || value.size < 1 || value.size > 50) {
    throw new Error('Revisa fechas (hasta 93 días), estado y número de pedido.');
  }
  return { from: value.from, until: value.until, state: value.state, source: value.source, query, page: value.page, size: value.size };
}
export function reconciliationLink(scope, item, movementId, reason, requestId) {
  cashScope(scope);
  reason = typeof reason === 'string' ? reason.trim() : '';
  if (!isCashId(requestId) || !isCashId(item?.orderId) || !isCashId(item?.receiptId) || !isCashId(movementId)
      || !Number.isSafeInteger(item.revision) || item.revision < 0 || item.revision > 2147483646 || reason.length < 5 || reason.length > 250 || hasControlCharacters(reason)) {
    throw new Error('Selecciona un movimiento y explica la vinculación con 5 a 250 caracteres.');
  }
  return Object.freeze({ scope: Object.freeze(cashScope(scope)), orderId: item.orderId, receiptId: item.receiptId, movementId, expectedRevision: item.revision, reason, requestId });
}
export function restoreReconciliationLink(value, scope) {
  if (value?.scope?.organizationId !== scope.organizationId || value?.scope?.branchId !== scope.branchId) throw new Error('El intento guardado pertenece a otro ámbito.');
  const restored = reconciliationLink(scope, { orderId: value.orderId, receiptId: value.receiptId, revision: value.expectedRevision }, value.movementId, value.reason, value.requestId);
  if (JSON.stringify(restored) !== JSON.stringify(value)) throw new Error('El intento de conciliación guardado está incompleto.');
  return restored;
}
export const reconciliationStorageKey = (account, scope, api) => cashPendingKey(account, scope, api).replace('gymvip_cash:', 'gymvip_reconciliation:');
