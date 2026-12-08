import { cashScope, cashPendingKey, isCashId } from './cashRegister.js';
import { campaignDay } from './crmCampaign.js';
import { hasControlCharacters } from './inputText.js';
export const SCHEDULE_ACTIONS = Object.freeze({ RESCHEDULE: 'Reprogramar clase', EDIT: 'Editar turno', CANCEL: 'Cancelar turno' });
const revision = r => Number.isInteger(r) && r >= 0 && r <= 2147483646;
const localTime = t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export function scheduleCommand(scope, kind, resource, fields, requestId) {
  const context = cashScope(scope), action = fields.action;
  if (!['CLASS', 'SHIFT'].includes(kind) || !isCashId(resource?.id) || !isCashId(requestId) || !revision(resource.revision) || (kind === 'CLASS' ? action !== 'RESCHEDULE' || !resource.canEdit || resource.status !== 'PROGRAMADA' : !['EDIT', 'CANCEL'].includes(action) || !(action === 'EDIT' ? resource.canEdit : resource.canCancel) || resource.status !== 'PROGRAMADO')) throw new Error('Actualiza el recurso y selecciona una acción disponible.');
  const reason = typeof fields.reason === 'string' ? fields.reason.trim() : '';
  if (reason.length < 8 || reason.length > 300 || hasControlCharacters(reason, { includeC1: true })) throw new Error('Escribe un motivo entre 8 y 300 caracteres.');
  const payload = { requestId, expectedRevision: resource.revision, action };
  if (kind === 'CLASS') {
    const start = fields.startsAtLima, duration = String(fields.durationMinutes ?? '');
    if (typeof start !== 'string' || start.length !== 16 || !campaignDay(start.slice(0, 10)) || start[10] !== 'T' || !localTime(start.slice(11)) || !/^[1-9]\d{1,2}$/.test(duration) || Number(duration) < 15 || Number(duration) > 480) throw new Error('Selecciona fecha/hora Lima y duración entera entre 15 y 480 minutos.');
    Object.assign(payload, { startsAtLima: start, durationMinutes: Number(duration) });
  } else {
    const edit = action === 'EDIT', notes = typeof fields.notes === 'string' ? fields.notes.trim() : '';
    if (edit && (!campaignDay(fields.shiftDate) || !localTime(fields.startTime) || !localTime(fields.endTime) || notes.length > 400 || hasControlCharacters(notes, { includeC1: true, allowLineBreaks: true }))) throw new Error('Revisa fecha, horas Lima y observaciones (hasta 400 caracteres).');
    if (edit) { const minutes = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)); let length = minutes(fields.endTime) - minutes(fields.startTime); if (length < 0) length += 1440; if (length < 15 || length > 960) throw new Error('El turno debe durar entre 15 minutos y 16 horas; una salida anterior indica el día siguiente.'); }
    Object.assign(payload, { shiftDate: edit ? fields.shiftDate : null, startTime: edit ? fields.startTime : null, endTime: edit ? fields.endTime : null, notes: edit ? notes : null });
  }
  Object.assign(payload, { reason, confirmed: true }); return { scope: context, kind, resourceId: resource.id, payload };
}
export function restoreScheduleCommand(value, scope, kind, id) {
  if (value?.kind !== kind || value.resourceId !== id || value.scope?.organizationId !== scope.organizationId || value.scope?.branchId !== scope.branchId) throw new Error('El intento corresponde a otro recurso o ámbito.');
  const r = { id, revision: value.payload?.expectedRevision, status: kind === 'CLASS' ? 'PROGRAMADA' : 'PROGRAMADO', canEdit: true, canCancel: true }, restored = scheduleCommand(scope, kind, r, value.payload || {}, value.payload?.requestId);
  if (JSON.stringify(value) !== JSON.stringify(restored)) throw new Error('El intento está incompleto. Consulta el historial antes de otro cambio.'); return restored;
}
export function schedulePendingKey(account, scope, api, kind, id) { if (!['CLASS', 'SHIFT'].includes(kind) || !isCashId(id)) throw new Error('Selecciona recurso.'); return cashPendingKey(account, scope, api).replace('gymvip_cash:', 'gymvip_schedule_change:') + JSON.stringify([kind, id]); }
export function shiftResource(row, scope) {
  if (row?.organization_id !== scope.organizationId || row?.branch_id !== scope.branchId || !isCashId(row?.id) || !isCashId(row.account_id) || !isCashId(row.branch_id) || !campaignDay(row.shift_date) || !Number.isInteger(row.revision) || row.revision < 0 || !['can_edit', 'can_cancel'].every(k => typeof row[k] === 'boolean') || !['status', 'notes', 'account_label', 'start_time', 'end_time'].every(k => typeof row[k] === 'string')) throw new Error('Actualiza el listado de turnos; el servidor necesita el contrato de cambios de horario.');
  return { id: row.id, label: row.account_label, revision: row.revision, status: row.status, canEdit: row.can_edit, canCancel: row.can_cancel, shiftDate: row.shift_date, startTime: row.start_time.slice(0, 5), endTime: row.end_time.slice(0, 5), notes: row.notes };
}
