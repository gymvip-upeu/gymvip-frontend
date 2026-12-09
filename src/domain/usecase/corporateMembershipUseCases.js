import { membershipAccessScope, isMembershipUuid } from '../model/membershipAccess.js';
import { corporateCreatePayload, corporateNominationPayload } from '../model/corporateMembership.js';
const uncertain = () => { throw Object.assign(new Error('No pudimos confirmar el cambio del contrato. Actualiza su estado antes de continuar.'), { uncertain: true }); };
function context(client, period, organization, branch) {
  if (!isMembershipUuid(client) || !isMembershipUuid(period)) throw new Error('Selecciona un pagador y un período válidos.');
  return membershipAccessScope(organization, branch);
}
export function createCorporateMembershipUseCases(repository) {
  return Object.freeze({
    read: (client, period, org, branch, token, signal) => repository.read(client, period, context(client, period, org, branch), token, signal),
    async create(client, period, org, branch, state, values, requestId, token, signal) {
      if (!state?.canConfigure) throw new Error('Actualiza el contrato y comprueba tus permisos para registrarlo.');
      const payload = corporateCreatePayload(values, requestId);
      const result = await repository.create(client, period, context(client, period, org, branch), payload, token, signal);
      if (result.contract?.requestId !== requestId || result.contract.sponsorRuc !== payload.sponsorRuc || result.contract.sponsorName !== payload.sponsorName) return uncertain();
      return result;
    },
    async nominate(client, period, org, branch, state, member, consent, token, signal) {
      const payload = corporateNominationPayload(state, member, consent);
      const result = await repository.nominate(client, period, context(client, period, org, branch), payload, token, signal);
      if (result.contract?.revision !== payload.expectedRevision + 1 || !result.nominees.some(row => row.clientId === member && row.active)) return uncertain();
      return result;
    },
    async revoke(client, period, org, branch, state, member, token, signal) {
      if (!state?.canManage || !Number.isSafeInteger(state.contract?.revision) || !isMembershipUuid(member)) throw new Error('Actualiza la nómina y tus permisos antes de retirar a una persona.');
      const result = await repository.revoke(client, period, context(client, period, org, branch), member, { expectedRevision: state.contract.revision }, token, signal);
      if (result.contract?.revision !== state.contract.revision + 1 || !result.nominees.some(row => row.clientId === member && !row.active)) return uncertain();
      return result;
    },
  });
}
