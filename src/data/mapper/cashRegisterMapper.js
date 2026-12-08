import { isCashId, cashCents, cashSignedCents } from '../../domain/model/cashRegister.js';
const invalid = () => { throw new Error('La respuesta de caja no pudo interpretarse. Actualiza o consulta al administrador.'); };
export function mapCashRegister(row, scope) {
  if (!isCashId(row?.id) || row.branchId !== scope.branchId || typeof row.code !== 'string' || !row.code
      || !['SANDBOX', 'LEGACY_UNCLASSIFIED'].includes(row.environment) || !['ABIERTA', 'CERRADA'].includes(row.status)
      || !Number.isSafeInteger(row.revision) || row.revision < 0 || !Number.isFinite(Date.parse(row.openedAt))) return invalid();
  if (row.environment === 'LEGACY_UNCLASSIFIED') { cashSignedCents(row.openingPen); cashSignedCents(row.expectedCashPen); }
  else { cashCents(row.openingPen); cashCents(row.expectedCashPen); }
  if (row.declaredCashPen != null) cashCents(row.declaredCashPen);
  if (row.closedAt != null && !Number.isFinite(Date.parse(row.closedAt))) return invalid();
  return { ...row };
}
export function mapCashList(value, scope) {
  const rows = value?.items, capabilities = value?.capabilities;
  if (!Array.isArray(rows) || new Set(rows.map(row => row?.id)).size !== rows.length) return invalid();
  if (!capabilities || !['sandboxEnabled', 'canOperate', 'canReverse', 'canExport'].every(key => typeof capabilities[key] === 'boolean')) return invalid();
  return { items: rows.map(row => mapCashRegister(row, scope)), capabilities: { ...capabilities } };
}
export function mapCashDetail(value, scope) {
  const register = mapCashRegister(value?.register, scope);
  if (!Array.isArray(value.movements) || !Array.isArray(value.totals) || !Array.isArray(value.assignablePosOrders) || typeof value.hasMore !== 'boolean'
      || !Number.isSafeInteger(value.pendingPosOrders) || value.pendingPosOrders < 0) return invalid();
  for (const row of value.movements) {
    if (!isCashId(row?.id) || !['INGRESO', 'EGRESO'].includes(row.type) || typeof row.method !== 'string' || typeof row.source !== 'string'
        || typeof row.concept !== 'string' || !Number.isFinite(Date.parse(row.createdAt)) || typeof row.reversed !== 'boolean'
        || typeof row.paymentLinked !== 'boolean' || typeof row.refundLinked !== 'boolean') return invalid();
    cashCents(row.amountPen, false);
  }
  for (const total of value.totals) {
    if (typeof total.method !== 'string' || !['incomePen', 'expensePen', 'netPen'].every(key => Number.isFinite(Number(total[key])))) return invalid();
  }
  for (const order of value.assignablePosOrders) {
    if (!isCashId(order?.id) || typeof order.number !== 'string' || !Number.isFinite(Date.parse(order.expiresAt))) return invalid();
    cashCents(order.totalPen);
  }
  return { ...value, register };
}
