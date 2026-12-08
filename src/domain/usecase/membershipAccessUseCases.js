import { membershipAccessScope, isMembershipUuid, studentVerificationPayload, familyAssignmentPayload } from '../model/membershipAccess.js';
const requireClient = client => { if (!isMembershipUuid(client)) throw new Error('Selecciona una ficha de socio válida.'); return client; };
const uncertain = () => { throw Object.assign(new Error('No pudimos confirmar el cambio. Actualiza las condiciones de la membresía.'), { uncertain: true }); };
export function createMembershipAccessUseCases(repository) {
  return Object.freeze({
    read: (client, organization, branch, token, signal) => repository.read(requireClient(client), membershipAccessScope(organization, branch), token, signal),
    candidates(client, organization, branch, query, token, signal) {
      if (!query || query.trim().length < 2 || query.trim().length > 80) throw new Error('Busca por nombre o código con 2 a 80 caracteres.');
      return repository.candidates(requireClient(client), membershipAccessScope(organization, branch), query.trim(), token, signal);
    },
    async verifyStudent(client, organization, branch, values, current, requestId, token, signal) {
      const payload = studentVerificationPayload(values, current, requestId);
      const result = await repository.verifyStudent(requireClient(client), membershipAccessScope(organization, branch), payload, token, signal);
      if (result.student?.requestId !== requestId || result.student?.institution !== payload.institution || result.student?.evidenceReference !== payload.evidenceReference
          || result.student?.validFrom !== payload.validFrom || result.student?.validUntil !== payload.validUntil) return uncertain();
      return result;
    },
    async revokeStudent(client, organization, branch, verificationId, reason, token, signal) {
      if (!isMembershipUuid(verificationId) || !reason || reason.trim().length < 5 || reason.trim().length > 300) throw new Error('Indica una acreditación y motivo de 5 a 300 caracteres.');
      const result = await repository.revokeStudent(requireClient(client), membershipAccessScope(organization, branch), verificationId, { reason: reason.trim() }, token, signal);
      if (result.student !== null) return uncertain();
      return result;
    },
    async assignFamily(client, organization, branch, period, beneficiary, relationship, consent, token, signal) {
      const payload = familyAssignmentPayload(period, beneficiary, relationship, consent);
      if (beneficiary === client) throw new Error('El titular ya ocupa una plaza del plan. Elige otra persona.');
      const result = await repository.assignFamily(requireClient(client), membershipAccessScope(organization, branch), period.id, payload, token, signal);
      if (result.periods.find(item => item.id === period.id)?.familyRevision !== period.familyRevision + 1
          || !result.familyMembers.some(item => item.periodId === period.id && item.clientId === beneficiary && item.active && item.relationship === relationship)) return uncertain();
      return result;
    },
    async revokeFamily(client, organization, branch, period, beneficiary, token, signal) {
      if (!period || !isMembershipUuid(period.id) || !isMembershipUuid(beneficiary) || !Number.isSafeInteger(period.familyRevision)) throw new Error('Actualiza el período y el beneficiario.');
      const result = await repository.revokeFamily(requireClient(client), membershipAccessScope(organization, branch), period.id, beneficiary, { expectedRevision: period.familyRevision }, token, signal);
      if (result.periods.find(item => item.id === period.id)?.familyRevision !== period.familyRevision + 1
          || result.familyMembers.some(item => item.periodId === period.id && item.clientId === beneficiary && item.active)) return uncertain();
      return result;
    },
  });
}
