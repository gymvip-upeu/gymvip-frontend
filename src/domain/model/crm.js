import { cashScope, cashPendingKey, isCashId } from './cashRegister.js';
import { hasControlCharacters } from './inputText.js';
export const CRM_CATEGORIES = Object.freeze({ RENEWAL: 'Renovación', ATTENDANCE: 'Asistencia', GENERAL: 'Seguimiento general' });
export const CRM_STATES = Object.freeze({ OPEN: 'Abierto', DONE: 'Finalizado', CANCELLED: 'Cancelado', ALL: 'Todos' });
const validDay = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const plain = (value, min, max) => typeof value === 'string' && value.trim().length >= min && value.trim().length <= max && !hasControlCharacters(value);
export function crmQuery(input) {
  const query = String(input.query || '').trim();
  if (!Object.hasOwn(CRM_STATES, input.status) || !['MINE', 'TEAM'].includes(input.owner) || !plain(query, 0, 100) || !Number.isInteger(input.page) || input.page < 0 || input.page > 5000 || !Number.isInteger(input.size) || input.size < 1 || input.size > 50) throw new Error('Revisa estado, responsable, búsqueda y página.');
  return { status: input.status, owner: input.owner, query, page: input.page, size: input.size };
}
export function crmCommand(scope, task, fields, requestId, today) {
  const create = fields.action === 'CREATE', form = create || fields.action === 'EDIT';
  const clientId = create ? fields.clientId : task?.clientId, revision = create ? 0 : task?.revision;
  if (!isCashId(requestId) || !isCashId(clientId) || !create && !isCashId(task?.id) || !['CREATE', 'EDIT', 'DONE', 'CANCEL'].includes(fields.action)
      || !Number.isInteger(revision) || revision < 0 || revision > 2147483646 || !validDay(today) || !plain(fields.reason, 8, 500)) throw new Error('Confirma miembro, motivo (8–500) y operación.');
  if (form && (!plain(fields.title, 8, 140) || !Object.hasOwn(CRM_CATEGORIES, fields.category) || !validDay(fields.dueDate)
      || fields.dueDate < today && (create || fields.dueDate !== task?.dueDate) || (Date.parse(fields.dueDate) - Date.parse(today)) / 86400000 > 366)) throw new Error('Indica título (8–140), categoría y vencimiento hasta un año.');
  return { scope: cashScope(scope), taskId: create ? null : task.id, baseDueDate: create ? null : task.dueDate, preparedOn: today,
    payload: { requestId, expectedRevision: revision, clientId, action: fields.action, title: form ? fields.title.trim() : null,
      category: form ? fields.category : null, dueDate: form ? fields.dueDate : null, reason: fields.reason.trim() } };
}
export function restoreCrmCommand(value, scope) {
  if (value?.scope?.organizationId !== scope.organizationId || value.scope.branchId !== scope.branchId) throw new Error('El seguimiento guardado pertenece a otro ámbito.');
  const command = crmCommand(scope, { id: value.taskId, clientId: value.payload?.clientId, revision: value.payload?.expectedRevision, dueDate: value.baseDueDate }, value.payload || {}, value.payload?.requestId, value.preparedOn);
  if (JSON.stringify(command) !== JSON.stringify(value)) throw new Error('El intento de seguimiento está incompleto. Consulta su historial.');
  return command;
}
export const crmStorageKey = (account, scope, api) => cashPendingKey(account, scope, api).replace('gymvip_cash:', 'gymvip_crm:');
