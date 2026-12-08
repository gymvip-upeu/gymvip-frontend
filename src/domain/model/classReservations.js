const UUID = /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;
export const isClassId = value => typeof value === 'string' && UUID.test(value);
export const RESERVATION_LABELS = Object.freeze({ RESERVADA: 'Confirmada', LISTA_ESPERA: 'En espera', CANCELADA: 'Cancelada' });
export function classScope(scope) {
  if (!isClassId(scope?.organizationId) || !isClassId(scope?.branchId)) throw new Error('Selecciona una empresa y sede para consultar sus clases.');
  return { organizationId: scope.organizationId, branchId: scope.branchId };
}
export function classCancellationPayload(item, reason) {
  if (!isClassId(item?.id) || item.status !== 'PROGRAMADA' || !Number.isSafeInteger(item.revision) || item.revision < 0
      || typeof reason !== 'string' || reason.trim().length < 5 || reason.trim().length > 300) {
    throw new Error('Actualiza la clase e indica un motivo de 5 a 300 caracteres.');
  }
  return { expectedRevision: item.revision, reason: reason.trim() };
}
