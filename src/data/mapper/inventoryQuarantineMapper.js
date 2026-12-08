import { isCashId } from '../../domain/model/cashRegister.js';
import { QUARANTINE_ACTIONS } from '../../domain/model/inventoryQuarantine.js';
const invalid = () => { throw new Error('La respuesta de cuarentena no pudo interpretarse. Actualiza antes de modificar inventario.'); };
const units = value => Number.isSafeInteger(value) && value >= 0;
function batch(value) {
  if (!isCashId(value?.id) || !/^CUA-[A-F0-9]{8}$/.test(value.code) || !/^RET-[A-F0-9]{8}$/.test(value.returnCode) || typeof value.orderNumber !== 'string'
      || typeof value.product !== 'string' || typeof value.presentation !== 'string' || typeof value.canReview !== 'boolean' || !Number.isFinite(Date.parse(value.receivedAt))
      || !['original', 'released', 'discarded', 'remaining', 'revision'].every(key => units(value[key])) || value.original < 1 || value.original > 2147483647
      || value.released + value.discarded + value.remaining !== value.original || value.canReview && value.remaining === 0) return invalid();
  return { ...value };
}
export function mapQuarantinePage(value, query) {
  if (!Array.isArray(value?.items) || value.page !== query.page || value.size !== query.size || typeof value.hasNext !== 'boolean' || value.items.length > query.size
      || new Set(value.items.map(item => item?.id)).size !== value.items.length) return invalid();
  const items = value.items.map(batch);
  if (items.some(item => query.state === 'OPEN' && item.remaining === 0 || query.state === 'RESOLVED' && item.remaining !== 0)) return invalid();
  return { ...value, items };
}
export function mapQuarantineDetail(value, id) {
  const item = batch(value?.batch);
  if (item.id !== id || !Array.isArray(value.history) || typeof value.hasMore !== 'boolean' || new Set(value.history.map(row => row?.id)).size !== value.history.length) return invalid();
  for (const row of value.history) if (!isCashId(row?.id) || !/^REV-[A-F0-9]{8}$/.test(row.code) || !Object.hasOwn(QUARANTINE_ACTIONS, row.action) || !units(row.quantity) || row.quantity < 1
      || typeof row.reason !== 'string' || !/^••••.{1,4}$/u.test(row.referenceMasked) || typeof row.eligibleForSale !== 'boolean' || row.eligibleForSale !== (row.action === 'RELEASE') || !Number.isFinite(Date.parse(row.recordedAt))) return invalid();
  return { batch: item, history: value.history.map(row => ({ ...row })), hasMore: value.hasMore };
}
