import { isClassId, RESERVATION_LABELS } from '../../domain/model/classReservations.js';
const invalid = () => { throw new Error('No pudimos interpretar las reservas. Actualiza o consulta al administrador.'); };
const integer = (value, minimum = 0) => Number.isSafeInteger(value) && value >= minimum;
export function mapTrainingClasses(value, scope) {
  if (!Array.isArray(value)) return invalid();
  const ids = new Set();
  return value.map(item => {
    if (!isClassId(item?.id) || ids.has(item.id) || item.branchId !== scope.branchId || !item.title?.trim()
        || !Number.isFinite(Date.parse(item.startsAt)) || !integer(item.capacity, 1) || !integer(item.reservedCount)
        || item.reservedCount > item.capacity || !integer(item.waitingCount) || !integer(item.revision)
        || !integer(item.durationMinutes, 1) || typeof item.status !== 'string' || typeof item.manageableByMe !== 'boolean') return invalid();
    ids.add(item.id);
    return { ...item };
  });
}
export function mapClassRoster(value) {
  if (!Array.isArray(value)) return invalid();
  const ids = new Set();
  return value.map(item => {
    if (!isClassId(item?.id) || ids.has(item.id) || !item.memberName?.trim() || !RESERVATION_LABELS[item.status]
        || !Number.isFinite(Date.parse(item.reservedAt)) || (item.cancelledAt != null && !Number.isFinite(Date.parse(item.cancelledAt)))
        || (item.status === 'LISTA_ESPERA' && !integer(item.waitlistPosition, 1))) return invalid();
    ids.add(item.id);
    return { ...item };
  });
}
