import { cashScope, cashPendingKey, isCashId } from './cashRegister.js';
import { campaignDay } from './crmCampaign.js';
import { hasControlCharacters } from './inputText.js';
export const BENEFIT_CATEGORIES = Object.freeze({ TRAINING: 'Entrenamiento', WELLBEING: 'Bienestar', EXPERIENCE: 'Experiencias' });
export const BENEFIT_TIERS = Object.freeze({ BRONCE: 'Bronce', ORO: 'Oro', BLACK_VIP: 'Black VIP' });
export const BENEFIT_STATES = Object.freeze({ DRAFT: 'Borrador', ACTIVE: 'Activo', INACTIVE: 'Inactivo' });
export const BENEFIT_REQUEST_STATES = Object.freeze({ REQUESTED: 'Pendiente de cumplimiento', FULFILLED: 'Cumplido', CANCELLED: 'Cancelado y puntos reintegrados' });
export const BENEFIT_ACTIONS = Object.freeze({ CREATE: 'Crear borrador', EDIT: 'Guardar borrador', ACTIVATE: 'Activar beneficio', DEACTIVATE: 'Inactivar beneficio', CANCEL: 'Cancelar y reintegrar puntos', FULFIL: 'Confirmar cumplimiento' });
const plain = (value, min, max, lines = false) => typeof value === 'string' && value.trim().length >= min && value.trim().length <= max && !hasControlCharacters(value, { includeC1: true, allowLineBreaks: lines });
const bounded = value => /^[1-9]\d{0,4}$/.test(String(value)) && Number(value) <= 10000;
export function benefitCommand(scope, kind, entity, fields, requestId, today) {
  const create = fields.action === 'CREATE', form = create || fields.action === 'EDIT', revision = create ? 0 : entity?.revision;
  if (!['CATALOG', 'REQUEST'].includes(kind) || !isCashId(requestId) || !create && !isCashId(entity?.id) || !Number.isInteger(revision) || revision < 0 || revision > 2147483646 || !plain(fields.reason, 8, 300) || !campaignDay(today)
      || !(kind === 'CATALOG' ? ['CREATE', 'EDIT', 'ACTIVATE', 'DEACTIVATE'] : ['CANCEL', 'FULFIL']).includes(fields.action)) throw new Error('Selecciona registro, operación y motivo (8–300 caracteres).');
  if (kind === 'CATALOG' && form && (!plain(fields.title, 8, 100) || !plain(fields.terms, 10, 1000, true) || !Object.hasOwn(BENEFIT_CATEGORIES, fields.category) || !Object.hasOwn(BENEFIT_TIERS, fields.minimumTier) || !bounded(fields.pointsCost) || !bounded(fields.capacity) || !campaignDay(fields.expiresOn) || fields.expiresOn < today || Date.parse(fields.expiresOn) - Date.parse(today) > 366 * 86400000)) throw new Error('Revisa título, condiciones, categoría, nivel, puntos/cupo (1–10000) y fecha hasta366 días.');
  const payload = { requestId, expectedRevision: revision, action: fields.action };
  if (kind === 'CATALOG') Object.assign(payload, { title: form ? fields.title.trim() : null, terms: form ? fields.terms.trim() : null, category: form ? fields.category : null, pointsCost: form ? Number(fields.pointsCost) : null, capacity: form ? Number(fields.capacity) : null, minimumTier: form ? fields.minimumTier : null, expiresOn: form ? fields.expiresOn : null });
  Object.assign(payload, { reason: fields.reason.trim(), confirmed: true });
  return { scope: cashScope(scope), kind, entityId: create ? null : entity.id, preparedOn: today, payload };
}
export function restoreBenefitCommand(value, scope) {
  if (value?.scope?.organizationId !== scope.organizationId || value.scope.branchId !== scope.branchId) throw new Error('El intento de beneficio pertenece a otra empresa o sede.');
  const command = benefitCommand(scope, value.kind, { id: value.entityId, revision: value.payload?.expectedRevision }, value.payload || {}, value.payload?.requestId, value.preparedOn);
  if (JSON.stringify(command) !== JSON.stringify(value)) throw new Error('El intento está incompleto. Consulta el historial antes de registrar otro.'); return command;
}
export const benefitStorageKey = (account, scope, api) => cashPendingKey(account, scope, api).replace('gymvip_cash:', 'gymvip_benefit:');
