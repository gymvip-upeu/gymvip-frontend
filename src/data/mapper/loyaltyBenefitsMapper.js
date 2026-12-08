import { mapAppointment } from './benefitAgendaMapper.js';
import { isCashId } from '../../domain/model/cashRegister.js';
import { campaignDay } from '../../domain/model/crmCampaign.js';
import { BENEFIT_CATEGORIES, BENEFIT_TIERS, BENEFIT_STATES, BENEFIT_REQUEST_STATES, BENEFIT_ACTIONS } from '../../domain/model/loyaltyBenefits.js';
const invalid = () => { throw new Error('La respuesta de beneficios no pudo interpretarse. Reintenta la consulta.'); };
function benefit(row) {
  if (!isCashId(row?.id) || !/^BEN-[A-F0-9]{8}$/.test(row.code) || typeof row.title !== 'string' || typeof row.terms !== 'string' || !Object.hasOwn(BENEFIT_CATEGORIES, row.category) || !Object.hasOwn(BENEFIT_TIERS, row.minimumTier) || !Object.hasOwn(BENEFIT_STATES, row.status) || !campaignDay(row.expiresOn) || !Number.isInteger(row.revision) || row.revision < 0 || !['pointsCost', 'capacity'].every(key => Number.isInteger(row[key]) && row[key] > 0 && row[key] <= 10000) || !Number.isInteger(row.remaining) || row.remaining < 0 || row.remaining > row.capacity || row.canRequest !== false || row.eligibility !== 'STAFF_VIEW') return invalid(); return { ...row };
}
export function mapBenefitPage(value, page) {
  if (!Array.isArray(value?.items) || value.items.length > 25 || value.page !== page || !campaignDay(value.today) || !['hasNext', 'canConfigure', 'canManage'].every(key => typeof value[key] === 'boolean')) return invalid(); return { ...value, items: value.items.map(benefit) };
}
export function mapBenefitDetail(value, id) {
  const row = benefit(value?.benefit); if (row.id !== id || !Array.isArray(value.history) || value.history.length > 100 || typeof value.hasMore !== 'boolean' || typeof value.canConfigure !== 'boolean') return invalid();
  for (const event of value.history) if (!Number.isInteger(event.revision) || event.revision < 0 || event.revision > row.revision || !Object.hasOwn(BENEFIT_ACTIONS, event.action) || typeof event.reason !== 'string' || typeof event.snapshot !== 'string' || !Number.isFinite(Date.parse(event.recordedAt))) return invalid(); return { ...value, benefit: row };
}
export function mapBenefitQueue(value, page, status) {
  if (!Array.isArray(value?.items) || value.items.length > 25 || value.page !== page || typeof value.hasNext !== 'boolean' || typeof value.canManage !== 'boolean') return invalid();
  for (const row of value.items) if (!isCashId(row?.id) || !isCashId(row.benefitId) || !/^CAN-[A-F0-9]{8}$/.test(row.code) || !Object.hasOwn(BENEFIT_REQUEST_STATES, row.status) || status !== 'ALL' && row.status !== status || !Number.isInteger(row.revision) || row.revision < 0 || !Number.isInteger(row.pointsCost) || row.pointsCost < 1 || row.pointsCost > 10000 || !['title', 'terms', 'branchName', 'memberName'].every(key => typeof row[key] === 'string') || !campaignDay(row.expiresOn) || typeof row.canCancel !== 'boolean' || typeof row.canFulfil !== 'boolean' || (row.canCancel || row.canFulfil) && row.status !== 'REQUESTED') return invalid(); return { ...value, items: value.items.map(row => ({ ...row, appointment: mapAppointment(row.appointment) })) };
}
