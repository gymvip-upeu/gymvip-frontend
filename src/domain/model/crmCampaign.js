import { cashScope, cashPendingKey, isCashId } from './cashRegister.js';
import { hasControlCharacters } from './inputText.js';
export const CAMPAIGN_SEGMENTS = Object.freeze({ ALL: 'Socios que aceptaron novedades', LOYALTY: 'Inscritos en fidelización que aceptaron novedades' });
export const CAMPAIGN_STATES = Object.freeze({ DRAFT: 'Borrador', PUBLISHED: 'Publicada en la app', CANCELLED: 'Cancelada' });
const text = (value, min, max, multiline = false) => typeof value === 'string' && value.trim().length >= min && value.trim().length <= max && !hasControlCharacters(value, { includeC1: true, allowLineBreaks: multiline });
export const campaignDay = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
export function campaignCommand(scope, campaign, fields, requestId, today) {
  const create = fields.action === 'CREATE', form = create || fields.action === 'EDIT', revision = create ? 0 : campaign?.revision;
  if (!isCashId(requestId) || !create && !isCashId(campaign?.id) || !['CREATE', 'EDIT', 'PUBLISH', 'CANCEL'].includes(fields.action) || !Number.isInteger(revision) || revision < 0 || revision > 2147483646 || !text(fields.reason, 8, 300) || !campaignDay(today)) throw new Error('Revisa la campaña, operación y motivo (8–300 caracteres).');
  if (form && (!text(fields.title, 8, 100) || !text(fields.message, 10, 1000, true) || !Object.hasOwn(CAMPAIGN_SEGMENTS, fields.segment) || !campaignDay(fields.expiresOn) || fields.expiresOn < today || Date.parse(fields.expiresOn) - Date.parse(today) > 90 * 86400000)) throw new Error('Completa título (8–100), mensaje (10–1000), audiencia y caducidad hasta 90 días.');
  return { scope: cashScope(scope), campaignId: create ? null : campaign.id, preparedOn: today, payload: { requestId, expectedRevision: revision, action: fields.action, title: form ? fields.title.trim() : null, message: form ? fields.message.trim() : null, segment: form ? fields.segment : null, expiresOn: form ? fields.expiresOn : null, reason: fields.reason.trim(), confirmed: true } };
}
export function restoreCampaignCommand(value, scope) {
  if (value?.scope?.organizationId !== scope.organizationId || value.scope.branchId !== scope.branchId) throw new Error('El intento pertenece a otra empresa o sede.');
  const restored = campaignCommand(scope, { id: value.campaignId, revision: value.payload?.expectedRevision }, value.payload || {}, value.payload?.requestId, value.preparedOn);
  if (JSON.stringify(value) !== JSON.stringify(restored)) throw new Error('El intento guardado está incompleto. Consulta el historial antes de otra publicación.');
  return restored;
}
export const campaignStorageKey = (account, scope, api) => cashPendingKey(account, scope, api).replace('gymvip_cash:', 'gymvip_campaign:');
