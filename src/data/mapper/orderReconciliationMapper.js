import { cashCents, isCashId, CASH_METHODS } from '../../domain/model/cashRegister.js';
import { RECONCILIATION_STATES, PAYMENT_PROOFS } from '../../domain/model/orderReconciliation.js';
const invalid = () => { throw new Error('La respuesta de conciliación no pudo interpretarse. Actualiza antes de continuar.'); };
const timestamp = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
export function mapReconciliationItem(row) {
  if (!isCashId(row?.orderId) || typeof row.number !== 'string' || !row.number || !['APP', 'POS'].includes(row.source)
      || !['SANDBOX', 'NOT_CLASSIFIED'].includes(row.environment) || !Object.hasOwn(RECONCILIATION_STATES, row.ledgerStatus)
      || row.ledgerStatus === 'ALL' || !CASH_METHODS.includes(row.method) || !timestamp(row.createdAt) || typeof row.canLink !== 'boolean'
      || !Number.isSafeInteger(row.revision) || row.revision < 0) return invalid();
  cashCents(row.expectedPen);
  if (row.receiptId != null) {
    if (!isCashId(row.receiptId) || !Object.hasOwn(PAYMENT_PROOFS, row.proof) || !timestamp(row.recordedAt)
        || typeof row.referenceMasked !== 'string' || !(row.referenceMasked === 'Mostrador' || /^••••.{1,4}$/u.test(row.referenceMasked))) return invalid();
    const recorded = cashCents(row.recordedPen, false), refund = cashCents(row.refundedPen);
    if (recorded !== cashCents(row.expectedPen) || refund > recorded) return invalid();
  } else if (row.canLink || row.recordedPen != null || row.ledgerStatus === 'RECORDED') return invalid();
  if (row.movementId != null && (!isCashId(row.movementId) || typeof row.cashCode !== 'string')) return invalid();
  if (row.gatewayStatus != null && !['CREATING', 'UNKNOWN', 'PENDING', 'PAID', 'REVIEW', 'EXPIRED'].includes(row.gatewayStatus)) return invalid();
  if (row.feeStatus === 'PROVIDER_REPORTED') {
    if (row.receiptId == null || cashCents(row.gatewayFeePen) + cashCents(row.merchantNetPen) !== cashCents(row.recordedPen)) return invalid();
  } else if (row.feeStatus !== 'PENDING_RECONCILIATION' || row.gatewayFeePen != null || row.merchantNetPen != null) return invalid();
  return { ...row };
}
export function mapReconciliationPage(value, query) {
  if (!Array.isArray(value?.items) || value.page !== query.page || value.size !== query.size || typeof value.hasNext !== 'boolean'
      || new Set(value.items.map(row => row?.orderId)).size !== value.items.length || value.items.length > query.size) return invalid();
  return { ...value, items: value.items.map(mapReconciliationItem) };
}
export function mapReconciliationDetail(value, order) {
  const item = mapReconciliationItem(value?.item);
  if (item.orderId !== order || !Array.isArray(value.reviews) || !value.reviews.every(review => timestamp(review.observedAt) && typeof review.reason === 'string')) return invalid();
  return { item, reviews: value.reviews.map(review => ({ ...review })) };
}
export function mapReconciliationCandidates(rows) {
  if (!Array.isArray(rows) || new Set(rows.map(row => row?.id)).size !== rows.length) return invalid();
  for (const row of rows) {
    if (!isCashId(row?.id) || typeof row.cashCode !== 'string' || !CASH_METHODS.includes(row.method) || typeof row.concept !== 'string' || !timestamp(row.createdAt)) return invalid();
    cashCents(row.amountPen, false);
  }
  return rows.map(row => ({ ...row }));
}
