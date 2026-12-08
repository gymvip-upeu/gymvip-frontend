import { cashScope, isCashId, cashPendingKey } from './cashRegister.js';
import { hasControlCharacters } from './inputText.js';
export const QUARANTINE_ACTIONS = Object.freeze({ RELEASE: 'Liberar a vendible', DISCARD: 'Dar de baja', RETAIN: 'Mantener retenido' });
export const QUARANTINE_STATES = Object.freeze({ OPEN: 'Con unidades retenidas', RESOLVED: 'Sin unidades retenidas', ALL: 'Todos los lotes' });
export function quarantineQuery(value) {
  const query = String(value.query || '').trim();
  if (!Object.hasOwn(QUARANTINE_STATES, value.state) || query.length > 80 || hasControlCharacters(query)
      || !Number.isSafeInteger(value.page) || value.page < 0 || value.page > 5000 || !Number.isSafeInteger(value.size) || value.size < 1 || value.size > 50) throw new Error('Revisa búsqueda (hasta 80 caracteres), estado y página.');
  return { state: value.state, query, page: value.page, size: value.size };
}
export function quarantineCommand(scope, batch, fields, requestId) {
  const text = String(fields.quantity ?? ''), reason = String(fields.reason || '').trim(), reference = String(fields.reference || '').trim();
  const quantity = Number(text);
  if (!isCashId(requestId) || !isCashId(batch?.id) || !Number.isSafeInteger(batch.revision) || batch.revision < 0 || batch.revision > 2147483646
      || !Number.isSafeInteger(batch.remaining) || batch.remaining < 1 || batch.remaining > 2147483647 || !Object.hasOwn(QUARANTINE_ACTIONS, fields.action)
      || !/^[1-9]\d{0,9}$/.test(text) || !Number.isSafeInteger(quantity) || quantity > batch.remaining || reason.length < 8 || reason.length > 500
      || reference.length < 8 || reference.length > 100 || hasControlCharacters(reason + reference) || fields.inspected !== true
      || fields.eligibleForSale !== (fields.action === 'RELEASE')) throw new Error('Indica unidades enteras dentro del saldo, motivo (8–500), referencia (8–100), inspección y aptitud para venta cuando corresponda.');
  return Object.freeze({ scope: Object.freeze(cashScope(scope)), batchId: batch.id, available: batch.remaining,
    payload: Object.freeze({ requestId, expectedRevision: batch.revision, action: fields.action, quantity, reason, reference, inspected: true, eligibleForSale: fields.eligibleForSale }) });
}
export function restoreQuarantineCommand(value, scope) {
  if (value?.scope?.organizationId !== scope.organizationId || value?.scope?.branchId !== scope.branchId) throw new Error('La inspección guardada pertenece a otro ámbito.');
  const command = quarantineCommand(scope, { id: value.batchId, revision: value.payload?.expectedRevision, remaining: value.available }, value.payload || {}, value.payload?.requestId);
  if (JSON.stringify(command) !== JSON.stringify(value)) throw new Error('El intento guardado está incompleto. Consulta el historial antes de liberar unidades.');
  return command;
}
export const quarantineStorageKey = (account, scope, api) => cashPendingKey(account, scope, api).replace('gymvip_cash:', 'gymvip_quarantine:');
