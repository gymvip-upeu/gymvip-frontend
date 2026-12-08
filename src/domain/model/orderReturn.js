import { cashScope, isCashId, cashPendingKey } from './cashRegister.js';
import { hasControlCharacters } from './inputText.js';
export const RETURN_MODES = Object.freeze({ CANCEL_UNDELIVERED: 'Cancelar entrega y clasificar la reserva', CONTINUE_ADJUSTMENT: 'Continuar entrega con ajuste comercial', RECEIVE_RETURN: 'Recibir productos ya entregados', NO_PHYSICAL_RETURN: 'Cerrar compensación sin recibir productos' });
export const RETURN_DISPOSITIONS = Object.freeze({ RESTOCK: 'Vendible', QUARANTINE: 'Cuarentena', DISCARD: 'Baja' });
const quantity = value => {
  if (!/^(0|[1-9]\d{0,9})$/.test(String(value ?? '')) || !Number.isSafeInteger(Number(value)) || Number(value) > 2147483647) throw new Error('Indica unidades enteras, sin letras, signos o decimales.');
  return Number(value);
};
export function returnCommand(scope, detail, fields, requestId) {
  const reason = String(fields.reason || '').trim(), reference = String(fields.receivingReference || '').trim();
  if (!isCashId(requestId) || !isCashId(detail?.orderId) || !isCashId(detail?.receiptId) || !Number.isSafeInteger(detail.revision) || detail.revision < 0 || detail.revision > 2147483646
      || !Object.hasOwn(RETURN_MODES, fields.mode) || !detail.allowedModes?.includes(fields.mode) || reason.length < 8 || reason.length > 500
      || reference.length > 100 || fields.mode === 'RECEIVE_RETURN' && reference.length < 8 || hasControlCharacters(reason + reference) || fields.inspected !== true
      || !Array.isArray(detail.items) || typeof detail.stockReleased !== 'boolean' || !Array.isArray(fields.lines) || fields.lines.length > 600) throw new Error('Revisa la decisión, el motivo (8–500 caracteres), la referencia de recepción y la confirmación de inspección.');
  const limits = detail.items.map(item => { if (!isCashId(item.id) || !Number.isSafeInteger(item.remaining) || item.remaining < 0 || item.remaining > 2147483647) throw new Error('Actualiza las unidades disponibles del pedido.'); return { id: item.id, remaining: item.remaining }; }).sort((a, b) => a.id.localeCompare(b.id));
  if (new Set(limits.map(item => item.id)).size !== limits.length) throw new Error('La respuesta repite un producto; actualiza el detalle.');
  const lines = fields.lines.map(line => {
    if (!isCashId(line.itemId) || !Object.hasOwn(RETURN_DISPOSITIONS, line.disposition) || quantity(line.quantity) <= 0) throw new Error('Revisa las unidades y destino de cada producto.');
    return { itemId: line.itemId, disposition: line.disposition, quantity: quantity(line.quantity) };
  }).sort((a, b) => a.itemId.localeCompare(b.itemId) || a.disposition.localeCompare(b.disposition));
  const physical = fields.mode === 'RECEIVE_RETURN' || fields.mode === 'CANCEL_UNDELIVERED' && !detail.stockReleased;
  if (physical !== (lines.length > 0) || new Set(lines.map(line => `${line.itemId}:${line.disposition}`)).size !== lines.length) throw new Error('Clasifica las unidades que corresponden a esta decisión, sin repetir producto y destino.');
  for (const line of lines) if (!limits.some(item => item.id === line.itemId)) throw new Error('Un producto no pertenece a este pedido.');
  for (const item of limits) {
    const total = lines.filter(line => line.itemId === item.id).reduce((sum, line) => sum + line.quantity, 0);
    if (total > item.remaining || fields.mode === 'CANCEL_UNDELIVERED' && !detail.stockReleased && total !== item.remaining) throw new Error('Clasifica todas las unidades reservadas al cancelar; nunca superes las unidades pendientes de cada producto.');
  }
  return Object.freeze({ scope: Object.freeze(cashScope(scope)), orderId: detail.orderId, receiptId: detail.receiptId, stockReleased: detail.stockReleased, limits: Object.freeze(limits),
    payload: Object.freeze({ requestId, expectedRevision: detail.revision, mode: fields.mode, reason, receivingReference: reference, inspected: true, lines: Object.freeze(lines) }) });
}
export function restoreReturnCommand(value, scope, order) {
  if (value?.scope?.organizationId !== scope.organizationId || value?.scope?.branchId !== scope.branchId || order && value.orderId !== order) throw new Error('El cierre guardado pertenece a otro ámbito o pedido.');
  const command = returnCommand(scope, { orderId: value.orderId, receiptId: value.receiptId, stockReleased: value.stockReleased, revision: value.payload?.expectedRevision, allowedModes: [value.payload?.mode], items: value.limits }, value.payload || {}, value.payload?.requestId);
  if (JSON.stringify(command) !== JSON.stringify(value)) throw new Error('El intento de cierre está incompleto. Consulta el historial antes de reponer unidades.');
  return command;
}
export function returnStorageKey(account, scope, api, order) { if (!isCashId(order)) throw new Error('Selecciona un pedido.'); return cashPendingKey(account, scope, api).replace('gymvip_cash:', 'gymvip_return:') + ':' + order; }
