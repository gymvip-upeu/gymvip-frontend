import { cashScope, cashCents, isCashId, cashPendingKey, CASH_METHODS } from './cashRegister.js';
import { reconciliationQuery } from './orderReconciliation.js';
import { hasControlCharacters } from './inputText.js';
export const FINANCE_METHODS = Object.freeze({ ALL: 'Todos los medios', EFECTIVO: 'Efectivo', YAPE: 'Yape', PLIN: 'Plin', TRANSFERENCIA: 'Transferencia', TARJETA: 'Tarjeta / pasarela' });
export function financialReportQuery(value) {
  const query = reconciliationQuery({ ...value, state: 'ALL', query: '', page: 0, size: 25 });
  if (!Object.hasOwn(FINANCE_METHODS, value.method)) throw new Error('Selecciona un medio de pago válido.');
  return { from: query.from, until: query.until, source: query.source, method: value.method };
}
export function refundCommand(scope, detail, fields, requestId) {
  const amount = cashCents(fields.amountPen, false), reason = String(fields.reason || '').trim(), reference = String(fields.reference || '').trim();
  if (!isCashId(requestId) || !isCashId(detail?.orderId) || !isCashId(detail?.receiptId) || !Number.isSafeInteger(detail.revision) || detail.revision < 0 || detail.revision > 2147483646
      || !CASH_METHODS.includes(detail.method) || detail.method === 'TARJETA' || amount > cashCents(detail.remainingPen)
      || reason.length < 8 || reason.length > 500 || reference.length > 100 || detail.method !== 'EFECTIVO' && !reference
      || hasControlCharacters(reason + reference) || fields.existingMovementId && !isCashId(fields.existingMovementId) || fields.disbursementConfirmed !== true) {
    throw new Error('Comprueba importe, referencia de devolución y motivo (8–500 caracteres), y confirma su entrega.');
  }
  return Object.freeze({ scope: Object.freeze(cashScope(scope)), orderId: detail.orderId, receiptId: detail.receiptId, method: detail.method,
    availablePen: cashCents(detail.remainingPen) / 100, expectedRevision: detail.revision, requestId, amountPen: amount / 100, reason, reference,
    existingMovementId: fields.existingMovementId || null, disbursementConfirmed: true });
}
export function restoreRefundCommand(value, scope, order) {
  if (value?.scope?.organizationId !== scope.organizationId || value?.scope?.branchId !== scope.branchId || order && value.orderId !== order) throw new Error('La devolución guardada pertenece a otro ámbito o pedido.');
  const command = refundCommand(scope, { orderId: value.orderId, receiptId: value.receiptId, revision: value.expectedRevision, method: value.method, remainingPen: value.availablePen }, value, value.requestId);
  if (JSON.stringify(command) !== JSON.stringify(value)) throw new Error('El intento de devolución está incompleto. Consulta su estado antes de repetirlo.');
  return command;
}
export function refundStorageKey(account, scope, api, order) {
  if (!isCashId(order)) throw new Error('Selecciona un pedido para consultar devoluciones.');
  return cashPendingKey(account, scope, api).replace('gymvip_cash:', 'gymvip_refund:') + ':' + order;
}
