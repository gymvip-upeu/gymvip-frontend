import { cashCents, isCashId, CASH_METHODS } from '../../domain/model/cashRegister.js';
const invalid = () => { throw new Error('La respuesta financiera no pudo interpretarse. Actualiza antes de continuar.'); };
const timestamp = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
const count = value => Number.isSafeInteger(value) && value >= 0;
function cents(value, signed = false) {
  const text = String(value ?? '');
  if (!(signed ? /^-?\d+(\.\d{1,2})?$/ : /^\d+(\.\d{1,2})?$/).test(text)) return invalid();
  const [whole, part = ''] = text.replace(/^-/, '').split('.'), result = Number(whole) * 100 + Number(part.padEnd(2, '0'));
  if (!Number.isSafeInteger(result)) return invalid();
  return text.startsWith('-') ? -result : result;
}
export function mapRefundDetail(value, order) {
  if (value?.orderId !== order || !isCashId(value.receiptId) || typeof value.number !== 'string' || !value.number || !count(value.revision)
      || !CASH_METHODS.includes(value.method) || !['COUNTER_CONFIRMED', 'STAFF_REVIEWED', 'PROVIDER_VERIFIED'].includes(value.proof)
      || typeof value.canRecord !== 'boolean' || !Array.isArray(value.items) || typeof value.hasMore !== 'boolean'
      || value.blockedReason != null && typeof value.blockedReason !== 'string') return invalid();
  if (cashCents(value.paidPen, false) - cashCents(value.refundedPen) !== cashCents(value.remainingPen)) return invalid();
  if (new Set(value.items.map(row => row?.id)).size !== value.items.length) return invalid();
  for (const row of value.items) {
    if (!isCashId(row?.id) || !/^DEV-[A-F0-9]{8}$/.test(row.code) || !['MANUAL_CONFIRMED', 'PROVIDER_OBSERVED'].includes(row.proof)
        || row.method !== value.method || typeof row.reason !== 'string' || !timestamp(row.recordedAt)
        || !(row.referenceMasked === 'Mostrador' || /^••••.{1,4}$/u.test(row.referenceMasked)) || row.cashCode != null && !/^CAJ-[A-F0-9]{8}$/.test(row.cashCode)) return invalid();
    cashCents(row.amountPen, false);
  }
  return { ...value, items: value.items.map(row => ({ ...row })) };
}
function validateAmounts(value) {
  if (!count(value.payments) || !count(value.refunds) || !count(value.reviewedPayments) || value.reviewedPayments > value.payments) return invalid();
  const gross = cents(value.grossPen), manual = cents(value.manualRefundPen), provider = cents(value.providerRefundPen), returned = cents(value.returnedPen);
  if (manual + provider !== returned || gross - returned !== cents(value.balancePen, true) || cents(value.reviewedGrossPen) > gross) return invalid();
}
export function mapFinancialReport(value, query) {
  if (!value || !['from', 'until', 'source', 'method'].every(key => value[key] === query[key]) || value.timeZone !== 'America/Lima'
      || value.basis !== 'PAYMENT_AND_REFUND_REGISTRATION_DATE' || value.reviewStatusAt !== 'CURRENT' || !timestamp(value.generatedAt)
      || !Array.isArray(value.rows) || value.rows.length > 930 || typeof value.canExport !== 'boolean' || !count(value.unregisteredOrders) || !count(value.pendingOrders)) return invalid();
  cents(value.undatedRefundPen); validateAmounts(value.totals);
  const keys = new Set();
  for (const row of value.rows) {
    const key = `${row.day}:${row.source}:${row.method}`;
    if (keys.has(key) || !/^\d{4}-\d{2}-\d{2}$/.test(row.day) || row.day < query.from || row.day > query.until || !['APP', 'POS'].includes(row.source)
        || !CASH_METHODS.includes(row.method) || query.source !== 'ALL' && row.source !== query.source || query.method !== 'ALL' && row.method !== query.method) return invalid();
    keys.add(key); validateAmounts(row);
  }
  for (const key of ['grossPen', 'manualRefundPen', 'providerRefundPen', 'returnedPen', 'balancePen', 'reviewedGrossPen']) {
    const total = value.rows.reduce((sum, row) => sum + cents(row[key], key === 'balancePen'), 0);
    if (!Number.isSafeInteger(total) || total !== cents(value.totals[key], key === 'balancePen')) return invalid();
  }
  for (const key of ['payments', 'refunds', 'reviewedPayments']) if (value.rows.reduce((sum, row) => sum + row[key], 0) !== value.totals[key]) return invalid();
  return { ...value, rows: value.rows.map(row => ({ ...row })), totals: { ...value.totals } };
}
