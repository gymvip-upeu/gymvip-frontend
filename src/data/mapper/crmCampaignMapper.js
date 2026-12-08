import { isCashId } from '../../domain/model/cashRegister.js';
import { CAMPAIGN_SEGMENTS, CAMPAIGN_STATES, campaignDay } from '../../domain/model/crmCampaign.js';
const invalid = () => { throw new Error('La respuesta de campañas no pudo interpretarse. Reintenta la consulta.'); };
function campaign(row) {
  if (!isCashId(row?.id) || !/^CAM-[A-F0-9]{8}$/.test(row.code) || typeof row.title !== 'string' || row.title.length > 100 || typeof row.message !== 'string' || row.message.length > 1000 || !Object.hasOwn(CAMPAIGN_SEGMENTS, row.segment) || !Object.hasOwn(CAMPAIGN_STATES, row.status) || !campaignDay(row.expiresOn) || !Number.isInteger(row.revision) || row.revision < 0 || !Number.isInteger(row.recipientCount) || row.recipientCount < 0 || row.recipientCount > 250) return invalid();
  return { ...row };
}
export function mapCampaignPage(value, page) {
  if (!Array.isArray(value?.items) || value.items.length > 25 || value.page !== page || typeof value.hasNext !== 'boolean' || typeof value.canManage !== 'boolean' || !campaignDay(value.today)) return invalid();
  const items = value.items.map(campaign); if (new Set(items.map(row => row.id)).size !== items.length) return invalid(); return { ...value, items };
}
export function mapCampaignDetail(value, id) {
  const row = campaign(value?.campaign);
  if (row.id !== id || typeof value.canManage !== 'boolean' || !Array.isArray(value.history) || value.history.length > 100 || typeof value.hasMore !== 'boolean') return invalid();
  for (const event of value.history) if (!Number.isInteger(event.revision) || event.revision < 0 || event.revision > row.revision || !['CREATE', 'EDIT', 'PUBLISH', 'CANCEL'].includes(event.action) || typeof event.reason !== 'string' || typeof event.title !== 'string' || typeof event.message !== 'string' || !Object.hasOwn(CAMPAIGN_SEGMENTS, event.segment) || !campaignDay(event.expiresOn) || !Number.isFinite(Date.parse(event.recordedAt))) return invalid();
  return { ...value, campaign: row };
}
export function mapCampaignAudience(value) {
  if (!Number.isInteger(value?.eligibleCount) || value.eligibleCount < 0 || value.eligibleCount > 251 || value.limit !== 250 || value.exceedsLimit !== (value.eligibleCount > value.limit) || !Number.isFinite(Date.parse(value.checkedAt))) return invalid(); return { ...value };
}
