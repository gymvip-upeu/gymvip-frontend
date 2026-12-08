import { cashCents, isCashId } from '../../domain/model/cashRegister.js';
import { RETURN_MODES } from '../../domain/model/orderReturn.js';
const invalid = () => { throw new Error('La respuesta de cierre no pudo interpretarse. Actualiza antes de modificar inventario.'); };
const units = value => Number.isSafeInteger(value) && value >= 0;
export function mapReturnDetail(value, order) {
  if (value?.orderId !== order || !isCashId(value.receiptId) || typeof value.number !== 'string' || !value.number || !units(value.revision)
      || !['delivered', 'stockReleased', 'financialHold', 'currentClosure', 'hasMore'].every(key => typeof value[key] === 'boolean')
      || typeof value.orderStatus !== 'string' || typeof value.fulfillmentStatus !== 'string' || !Array.isArray(value.allowedModes)
      || !value.allowedModes.every(mode => Object.hasOwn(RETURN_MODES, mode)) || new Set(value.allowedModes).size !== value.allowedModes.length
      || value.blockedReason != null && typeof value.blockedReason !== 'string' || !Array.isArray(value.items) || !Array.isArray(value.history)) return invalid();
  cashCents(value.refundedPen);
  if (cashCents(value.uncoveredValuePen) !== Math.max(0, cashCents(value.physicalValuePen) - cashCents(value.refundedPen))) return invalid();
  if (new Set(value.items.map(row => row?.id)).size !== value.items.length || new Set(value.history.map(row => row?.id)).size !== value.history.length) return invalid();
  for (const item of value.items) {
    if (!isCashId(item?.id) || typeof item.name !== 'string' || typeof item.presentation !== 'string' || !['ordered', 'handled', 'remaining', 'restocked', 'quarantined', 'discarded'].every(key => units(item[key]))
        || item.ordered > 2147483647 || item.handled + item.remaining !== item.ordered || item.restocked + item.quarantined + item.discarded !== item.handled) return invalid();
  }
  for (const row of value.history) {
    if (!isCashId(row?.id) || !/^RET-[A-F0-9]{8}$/.test(row.code) || !Object.hasOwn(RETURN_MODES, row.mode) || typeof row.reason !== 'string' || typeof row.holdReleased !== 'boolean'
        || !Number.isFinite(Date.parse(row.recordedAt)) || !(row.referenceMasked === 'Sin recepción' || /^••••.{1,4}$/u.test(row.referenceMasked))
        || !['restocked', 'quarantined', 'discarded'].every(key => units(row[key]))) return invalid();
    cashCents(row.refundedPen, false);
  }
  return { ...value, items: value.items.map(item => ({ ...item })), history: value.history.map(row => ({ ...row })) };
}
