import { isCashId } from '../../domain/model/cashRegister.js';
import { CRM_CATEGORIES } from '../../domain/model/crm.js';
const invalid = () => { throw new Error('La respuesta de seguimiento no pudo interpretarse. Vuelve a consultar el listado.'); };
function task(value) {
  if (!isCashId(value?.id) || !isCashId(value.clientId) || !/^SEG-[A-F0-9]{8}$/.test(value.code) || !['memberName', 'ownerName', 'title', 'dueDate'].every(key => typeof value[key] === 'string')
      || value.memberCode !== null && typeof value.memberCode !== 'string' || !Object.hasOwn(CRM_CATEGORIES, value.category) || !['OPEN', 'DONE', 'CANCELLED'].includes(value.status)
      || !Number.isInteger(value.revision) || value.revision < 0 || !Number.isFinite(Date.parse(value.dueDate)) || typeof value.memberAvailable !== 'boolean' || typeof value.mine !== 'boolean' || typeof value.canChange !== 'boolean' || value.canChange && value.status !== 'OPEN') return invalid();
  return { ...value };
}
export function mapCrmPage(value, query) {
  if (!Array.isArray(value?.items) || value.items.length > query.size || value.page !== query.page || value.size !== query.size || typeof value.hasNext !== 'boolean' || typeof value.canCreate !== 'boolean' || typeof value.canTeam !== 'boolean' || !Number.isFinite(Date.parse(value.today))) return invalid();
  const items = value.items.map(task);
  if (new Set(items.map(item => item.id)).size !== items.length || items.some(item => query.owner === 'MINE' && !item.mine || query.status !== 'ALL' && item.status !== query.status)) return invalid();
  return { ...value, items };
}
export function mapCrmCandidates(value) { if (!Array.isArray(value) || value.length > 20 || value.some(item => !isCashId(item?.id) || typeof item.name !== 'string' || item.code !== null && typeof item.code !== 'string')) return invalid(); return value.map(item => ({ ...item })); }
export function mapCrmDetail(value, id) {
  const row = task(value?.task);
  if (row.id !== id || !Array.isArray(value.history) || value.history.length > 100 || typeof value.hasMore !== 'boolean') return invalid();
  for (const event of value.history) if (!event || !['CREATE', 'EDIT', 'DONE', 'CANCEL'].includes(event.action) || !Number.isInteger(event.revision) || event.revision < 0 || event.revision > row.revision
    || !['title', 'reason', 'dueDate'].every(key => typeof event[key] === 'string') || !Object.hasOwn(CRM_CATEGORIES, event.category) || !['OPEN', 'DONE', 'CANCELLED'].includes(event.status) || !Number.isFinite(Date.parse(event.recordedAt))) return invalid();
  return { task: row, history: value.history.map(event => ({ ...event })), hasMore: value.hasMore };
}
