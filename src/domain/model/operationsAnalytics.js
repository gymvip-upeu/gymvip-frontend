import { isCashId } from './cashRegister.js';

const day = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
};
export function analyticsScope(value) {
  if (!isCashId(value?.organizationId) || value.branchId && !isCashId(value.branchId)) throw new Error('Selecciona empresa y sede autorizadas.');
  return { organizationId: value.organizationId, branchId: value.branchId || '' };
}
export function analyticsQuery(value, today) {
  if (!day(value?.from) || !day(value?.until) || !day(today) || value.from < '1900-01-01' || value.until > today
      || value.until < value.from || (Date.parse(value.until) - Date.parse(value.from)) / 86400000 > 92) throw new Error('Elige un período de hasta93 días sin fechas futuras.');
  return { from: value.from, until: value.until };
}
export function analyticsInitialPeriod(today) {
  if (!day(today)) throw new Error('No se pudo determinar la fecha local.');
  const start = new Date(today + 'T00:00:00Z'); start.setUTCDate(start.getUTCDate() - 29);
  return { from: start.toISOString().slice(0, 10), until: today };
}
