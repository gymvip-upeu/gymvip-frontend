import { isMembershipUuid, isAccessDate } from './membershipAccess.js';
const invalid = message => { throw new Error(message || 'No pudimos interpretar el contrato corporativo. Actualiza su estado.'); };
const revision = value => Number.isSafeInteger(value) && value > 0;
const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
export function isCorporateRuc(value) {
  if (typeof value !== 'string' || !/^\d{11}$/.test(value)) return false;
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  let check = 11 - weights.reduce((sum, weight, index) => sum + weight * Number(value[index]), 0) % 11;
  if (check === 10) check = 0;
  if (check === 11) check = 1;
  return check === Number(value[10]);
}
export function corporateCreatePayload(values, requestId) {
  if (!isMembershipUuid(requestId) || !isCorporateRuc(values?.sponsorRuc) || !text(values?.sponsorName, 160)) invalid('Revisa el RUC, nombre del patrocinador y referencia de la operación.');
  return { requestId, sponsorRuc: values.sponsorRuc, sponsorName: values.sponsorName.trim() };
}
export function readCorporateSummary(data, client, period, scope) {
  if (!data || data.clientId !== client || data.periodId !== period || !isAccessDate(data.asOfDate)
      || !Number.isSafeInteger(data.maxMembers) || data.maxMembers < 1 || data.maxMembers > 200
      || ['paid', 'cancelled', 'canConfigure', 'canManage'].some(key => typeof data[key] !== 'boolean') || !Array.isArray(data.nominees)) invalid();
  const contract = data.contract;
  if (contract !== null && (!contract || !isMembershipUuid(contract.membershipId) || !isMembershipUuid(contract.requestId)
      || !/^COR-[A-F0-9]{10}$/.test(contract.code) || !revision(contract.revision) || !isCorporateRuc(contract.sponsorRuc)
      || !text(contract.sponsorName, 160) || contract.organizationId !== scope.organizationId
      || !isMembershipUuid(contract.branchId) || scope.branchId && contract.branchId !== scope.branchId)) invalid();
  if (data.canManage && (!contract || !data.paid || data.cancelled) || data.canConfigure && (contract || !data.paid || data.cancelled)) invalid();
  if (!contract && data.nominees.length || data.nominees.length > data.maxMembers
      || new Set(data.nominees.map(row => row?.clientId)).size !== data.nominees.length
      || data.nominees.some(row => !row || !isMembershipUuid(row.clientId) || !text(row.name, 250) || typeof row.active !== 'boolean' || row.code !== null && !text(row.code, 100))) invalid();
  return { ...data, contract: contract ? { ...contract } : null, nominees: data.nominees.map(row => ({ ...row })) };
}
export function corporateNominationPayload(state, beneficiaryClientId, consentConfirmed) {
  if (!state?.canManage || !revision(state.contract?.revision) || !isMembershipUuid(beneficiaryClientId) || consentConfirmed !== true) invalid('Selecciona una ficha y confirma su consentimiento o el de su representante legal.');
  if (!state.nominees.some(row => row.clientId === beneficiaryClientId) && state.nominees.length >= state.maxMembers) invalid('El período alcanzó su límite histórico de personas. La baja no transfiere una plaza.');
  return { beneficiaryClientId, consentConfirmed: true, expectedRevision: state.contract.revision };
}
