import { readPlanAccessTerms } from '../../domain/model/planAccessTerms.js';
import { isMembershipUuid, isAccessDate, FAMILY_RELATIONSHIPS } from '../../domain/model/membershipAccess.js';
const invalid = () => { throw new Error('No pudimos confirmar las condiciones de la membresía. Actualiza su estado.'); };
const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;

function periodFromDto(period) {
  if (!period || !isMembershipUuid(period.id) || !isMembershipUuid(period.holderClientId) || !text(period.planName, 120)
      || !isAccessDate(period.startDate) || !isAccessDate(period.endExclusive) || period.endExclusive <= period.startDate
      || typeof period.paid !== 'boolean' || typeof period.cancelled !== 'boolean' || typeof period.beneficiary !== 'boolean'
      || !Number.isSafeInteger(period.familyRevision) || period.familyRevision < 0 || !period.accessTerms) return invalid();
  const accessTerms = readPlanAccessTerms(period.accessTerms);
  if (accessTerms.mode === 'SESSIONS' && (!Number.isInteger(period.usedSessions) || period.usedSessions < 0
      || period.usedSessions > accessTerms.includedSessions || period.remainingSessions !== accessTerms.includedSessions - period.usedSessions)) return invalid();
  return { ...period, accessTerms };
}
export function membershipAccessFromDto(data, clientId) {
  if (!data || data.clientId !== clientId || !isAccessDate(data.asOfDate) || !Array.isArray(data.periods)
      || !Array.isArray(data.beneficiaryPeriods) || !Array.isArray(data.familyMembers)) return invalid();
  let student = null;
  if (data.student !== null) {
    const value = data.student;
    if (!value || !isMembershipUuid(value.id) || !isMembershipUuid(value.requestId) || value.clientId !== clientId
        || !text(value.institution, 160) || !text(value.evidenceReference, 200) || !isAccessDate(value.validFrom)
        || !isAccessDate(value.validUntil) || value.validUntil < value.validFrom || value.revokedAt !== null) return invalid();
    student = { ...value };
  }
  const periods = data.periods.map(periodFromDto), beneficiaryPeriods = data.beneficiaryPeriods.map(periodFromDto);
  if (periods.some(period => period.holderClientId !== clientId || period.beneficiary) || beneficiaryPeriods.some(period => !period.beneficiary)) return invalid();
  const ownPeriods = new Map(periods.map(period => [period.id, period]));
  if (ownPeriods.size !== periods.length) return invalid();
  const familyMembers = data.familyMembers.map(member => {
    if (!member || !ownPeriods.has(member.periodId) || !isMembershipUuid(member.clientId) || !text(member.name, 250)
        || (member.code !== null && !text(member.code, 100)) || !FAMILY_RELATIONSHIPS.some(item => item.value === member.relationship)
        || typeof member.active !== 'boolean' || ownPeriods.get(member.periodId).accessTerms.mode !== 'FAMILY') return invalid();
    return { ...member };
  });
  if (new Set(familyMembers.map(member => member.periodId + ':' + member.clientId)).size !== familyMembers.length
      || periods.some(period => period.accessTerms.mode === 'FAMILY' && familyMembers.filter(member => member.periodId === period.id).length + 1 > period.accessTerms.maxMembers)) return invalid();
  return { clientId, asOfDate: data.asOfDate, student, periods, beneficiaryPeriods, familyMembers };
}
export function familyCandidatesFromDto(data) {
  if (!Array.isArray(data) || data.length > 20) return invalid();
  const values = data.map(value => {
    if (!value || !isMembershipUuid(value.id) || !text(value.name, 250) || (value.code !== null && !text(value.code, 100))) return invalid();
    return { id: value.id, name: value.name, code: value.code };
  });
  if (new Set(values.map(value => value.id)).size !== values.length) return invalid();
  return values;
}
