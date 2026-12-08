import { hasControlCharacters } from './inputText.js';
const UUID = /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;
export const isCashId = value => typeof value === 'string' && UUID.test(value);
export const CASH_METHODS = Object.freeze(['EFECTIVO', 'YAPE', 'PLIN', 'TRANSFERENCIA', 'TARJETA']);
export function cashScope(scope) {
  if (!isCashId(scope?.organizationId) || !isCashId(scope?.branchId)) throw new Error('Selecciona una empresa y sede para consultar su caja.');
  return { organizationId: scope.organizationId, branchId: scope.branchId };
}
export function cashCents(value, zero = true) {
  const text = String(value ?? '');
  if (!/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/.test(text)) throw new Error('Indica un importe en soles con hasta dos decimales, sin letras ni valores negativos.');
  const [whole, part = ''] = text.split('.');
  const cents = Number(whole) * 100 + Number(part.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents) || cents > 999999999999 || (!zero && cents === 0)) throw new Error('El importe está fuera del rango permitido.');
  return cents;
}
export function cashSignedCents(value) {
  const text = String(value ?? '');
  return text.startsWith('-') ? -cashCents(text.slice(1)) : cashCents(text);
}
const clean = (value, min, max) => {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text.length < min || text.length > max || hasControlCharacters(text)) throw new Error('Revisa el concepto, referencia o motivo y su longitud.');
  return text;
};
export function cashCommand(kind, scope, draft, requestId) {
  const context = cashScope(scope);
  if (!isCashId(requestId)) throw new Error('No se pudo identificar la operación.');
  let payload, registerId = null, movementId = null, orderId = null;
  if (kind === 'open') payload = { requestId, openingPen: cashCents(draft.openingPen) / 100, notes: clean(draft.notes, 0, 400) };
  else {
    registerId = draft.registerId;
    if (!isCashId(registerId) || !Number.isSafeInteger(draft.expectedRevision) || draft.expectedRevision < 0 || draft.expectedRevision > 2147483646) throw new Error('Actualiza la caja antes de modificarla.');
    const base = { requestId, expectedRevision: draft.expectedRevision };
    if (kind === 'movement') {
      if (!['INGRESO', 'EGRESO'].includes(draft.type) || !CASH_METHODS.includes(draft.method)) throw new Error('Selecciona un tipo y medio válidos.');
      payload = { ...base, type: draft.type, method: draft.method, amountPen: cashCents(draft.amountPen, false) / 100, concept: clean(draft.concept, 5, 250), reference: clean(draft.reference, 0, 120) };
    } else if (kind === 'close') payload = { ...base, declaredCashPen: cashCents(draft.declaredCashPen) / 100, reason: clean(draft.reason, 0, 300) };
    else if (kind === 'reverse' && isCashId(draft.movementId)) { movementId = draft.movementId; payload = { ...base, reason: clean(draft.reason, 5, 250) }; }
    else if (kind === 'assign' && isCashId(draft.orderId)) { orderId = draft.orderId; payload = { ...base, reason: clean(draft.reason, 5, 250) }; }
    else throw new Error('La operación de caja no es válida.');
  }
  return Object.freeze({ kind, scope: Object.freeze(context), registerId, movementId, orderId, payload: Object.freeze(payload) });
}
export function restoreCashCommand(value, scope) {
  if (!value || value.scope?.organizationId !== scope.organizationId || value.scope?.branchId !== scope.branchId) throw new Error('La operación guardada no corresponde a este ámbito.');
  const restored = cashCommand(value.kind, scope, { ...value.payload, registerId: value.registerId, movementId: value.movementId, orderId: value.orderId }, value.payload?.requestId);
  if (JSON.stringify(restored) !== JSON.stringify(value)) throw new Error('La operación guardada está incompleta. Revisa la caja antes de continuar.');
  return restored;
}
export function cashPendingKey(accountId, scope, apiBaseUrl) {
  cashScope(scope);
  if (!isCashId(accountId) || typeof apiBaseUrl !== 'string') throw new Error('Confirma la sesión antes de operar la caja.');
  return 'gymvip_cash:' + JSON.stringify([accountId, scope.organizationId, scope.branchId, apiBaseUrl.replace(/\/$/, '') || 'same-origin']);
}
