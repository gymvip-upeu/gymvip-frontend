import { cashScope, cashPendingKey, isCashId } from './cashRegister.js';
import { campaignDay } from './crmCampaign.js';
import { hasControlCharacters } from './inputText.js';
export const APPOINTMENT_STATES = Object.freeze({ SCHEDULED: 'Programada', COMPLETED: 'Completada', CANCELLED: 'Anulada' });
export const appointmentTime = value => new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
export function agendaRange(from = '', until = '', page = 0) {
  if (!Number.isInteger(page) || page < 0 || page > 5000 || Boolean(from) !== Boolean(until) || from && (!campaignDay(from) || !campaignDay(until) || until < from || Date.parse(until) - Date.parse(from) > 30 * 86400000)) throw new Error('Selecciona un intervalo de hasta 31 días y una página válida.');
  return { ...(from ? { from, until } : {}), page };
}
export function agendaCommand(scope, row, fields, requestId) {
  const context = cashScope(scope), appointment = row?.appointment;
  if (!isCashId(requestId) || !isCashId(row?.requestId) || !Number.isInteger(row.requestRevision) || row.requestRevision < 0 || row.requestRevision > 2147483646 || row.requestStatus !== 'REQUESTED' || !row.canManage || !['SCHEDULE', 'CANCEL'].includes(fields.action) || appointment && (!isCashId(appointment.id) || !Number.isInteger(appointment.revision) || appointment.revision < 0 || appointment.revision > 2147483646)) throw new Error('Actualiza y selecciona una solicitud pendiente en esta sede.');
  const reason = String(fields.reason || '').trim();
  if (reason.length < 8 || reason.length > 300 || hasControlCharacters(reason, { includeC1: true })) throw new Error('Escribe un motivo entre 8 y 300 caracteres.');
  let responsibleId = null, startsAtLima = null, durationMinutes = null;
  if (fields.action === 'SCHEDULE') {
    if (row.canSchedule === false) throw new Error('La solicitud ya no permite programar en esta sede.');
    responsibleId = fields.responsibleId; startsAtLima = fields.startsAtLima;
    durationMinutes = Number(fields.durationMinutes);
    if (!isCashId(responsibleId) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(startsAtLima || '') || !campaignDay(startsAtLima.slice(0, 10)) || !Number.isFinite(Date.parse(startsAtLima + '-05:00')) || !Number.isInteger(durationMinutes) || durationMinutes < 15 || durationMinutes > 180 || durationMinutes % 15) throw new Error('Selecciona responsable, fecha, hora de Lima y duración en bloques de 15 minutos.');
  } else if (appointment?.status !== 'SCHEDULED') throw new Error('Selecciona una cita programada para anularla.');
  return { scope: context, requestId: row.requestId, appointmentId: appointment?.id || null, payload: { requestId, action: fields.action, expectedRequestRevision: row.requestRevision, expectedAppointmentRevision: appointment?.revision ?? 0, responsibleId, startsAtLima, durationMinutes, reason, confirmed: true } };
}
export function restoreAgendaCommand(value, scope) {
  if (value?.scope?.organizationId !== scope.organizationId || value?.scope?.branchId !== scope.branchId) throw new Error('El intento no corresponde a esta empresa y sede.');
  const p = value.payload, row = { requestId: value.requestId, requestRevision: p?.expectedRequestRevision, requestStatus: 'REQUESTED', canManage: true, appointment: value.appointmentId == null ? null : { id: value.appointmentId, revision: p?.expectedAppointmentRevision, status: 'SCHEDULED' } };
  const result = agendaCommand(scope, row, p || {}, p?.requestId);
  if (JSON.stringify(result) !== JSON.stringify(value)) throw new Error('El intento guardado está incompleto. Revisa la agenda antes de otra operación.');
  return result;
}
export const agendaPendingKey = (account, scope, api) => cashPendingKey(account, scope, api).replace('gymvip_cash:', 'gymvip_benefit_agenda:');
