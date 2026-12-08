import { isCashId } from '../../domain/model/cashRegister.js';
import { campaignDay } from '../../domain/model/crmCampaign.js';
import { APPOINTMENT_STATES } from '../../domain/model/benefitAgenda.js';
import { SCHEDULE_ISSUES } from '../../domain/model/scheduleAvailability.js';
const invalid = () => { throw new Error('No se pudo interpretar la agenda. Actualiza la consulta.'); };
export function mapAppointment(a) {
  if (a == null) return null;
  const duration = (Date.parse(a.endsAt) - Date.parse(a.startsAt)) / 60000;
  if (!isCashId(a.id) || a.code !== 'CIT-' + a.id.slice(0, 8).toUpperCase() || typeof a.responsibleName !== 'string' || !a.responsibleName.trim() || !Object.hasOwn(APPOINTMENT_STATES, a.status) || !Number.isInteger(a.revision) || a.revision < 0 || !Number.isFinite(duration) || duration < 15 || duration > 180 || duration % 15) return invalid(); return { ...a };
}
function entry(e) {
  if (!isCashId(e?.requestId) || !/^CAN-[A-F0-9]{8}$/.test(e.requestCode) || !Number.isInteger(e.requestRevision) || e.requestRevision < 0 || !['REQUESTED', 'FULFILLED', 'CANCELLED'].includes(e.requestStatus) || !['benefitTitle', 'memberName', 'branchName'].every(k => typeof e[k] === 'string' && e[k].trim()) || !campaignDay(e.expiresOn) || typeof e.canSchedule !== 'boolean' || e.canSchedule && !e.canManage || typeof e.canManage !== 'boolean' || e.canManage && e.requestStatus !== 'REQUESTED' || e.responsibleId != null && !isCashId(e.responsibleId)) return invalid(); return { ...e, appointment: mapAppointment(e.appointment) };
}
export function mapAgendaPage(value, range, scope) {
  if (!isCashId(value?.accountId) || value.organizationId !== scope.organizationId || value.branchId !== scope.branchId || !Number.isFinite(Date.parse(value.generatedAt)) || !Array.isArray(value?.items) || value.items.length > 25 || value.page !== range.page || !['hasNext', 'canManage', 'assignedOnly'].every(k => typeof value[k] === 'boolean') || ![value.today, value.from, value.until].every(campaignDay) || range.from && (value.from !== range.from || value.until !== range.until)) return invalid();
  const items = value.items.map(entry); if (items.some(e => !e.appointment) || new Set(items.map(e => e.requestId)).size !== items.length || value.assignedOnly && (value.canManage || items.some(e => e.canManage))) return invalid(); return { ...value, items };
}
export function mapAgendaDetail(v, id) { const e = entry(v?.entry); if (e.requestId !== id || !Array.isArray(v.history) || v.history.length > 100 || typeof v.hasMore !== 'boolean' || v.history.some(h => !Number.isInteger(h.revision) || h.revision < 0 || !['SCHEDULE', 'CANCEL', 'FULFIL'].includes(h.action) || typeof h.reason !== 'string' || !Number.isFinite(Date.parse(h.recordedAt)))) return invalid(); return { ...v, entry: e }; }
export function mapCandidates(v) { if (!Array.isArray(v?.items) || v.items.length > 20 || typeof v.hasMore !== 'boolean' || v.items.some(r => !isCashId(r.id) || typeof r.name !== 'string' || !r.name.trim()) || new Set(v.items.map(r => r.id)).size !== v.items.length) return invalid(); return { ...v }; }
export function mapAvailability(value, command) {
  const p = command.payload;
  if (!isCashId(value?.accountId) || value.organizationId !== command.scope.organizationId || value.branchId !== command.scope.branchId || value.requestId !== command.requestId || value.requestRevision !== p.expectedRequestRevision || (value.appointmentId ?? null) !== command.appointmentId || value.appointmentRevision !== p.expectedAppointmentRevision || value.responsibleId !== p.responsibleId || value.startsAtLima !== p.startsAtLima || value.durationMinutes !== p.durationMinutes || !Number.isFinite(Date.parse(value.checkedAt)) || !Array.isArray(value.issues) || value.issues.length > 8 || value.issues.some(issue => !Object.hasOwn(SCHEDULE_ISSUES, issue)) || new Set(value.issues).size !== value.issues.length || value.available !== (value.issues.length === 0)) return invalid();
  return { ...value, issues: [...value.issues] };
}
