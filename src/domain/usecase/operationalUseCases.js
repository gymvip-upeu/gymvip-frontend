import { assertRepository } from '../repository/contract.js';
import { OPERATIONAL_OPERATIONS } from '../repository/operationalRepository.js';
export function createOperationalUseCases(repository) {
  assertRepository(repository, OPERATIONAL_OPERATIONS, 'operational');

  async function createEnterpriseBranch(payload, token, organizationId) {
    if (['name','city','district','address'].some(key => !String(payload?.[key] || '').trim())) throw new Error('Complete los campos obligatorios de la sede.');
    if (payload.capacity != null && (!Number.isInteger(payload.capacity) || payload.capacity < 1 || payload.capacity > 100000)) throw new Error('El aforo debe ser un entero entre 1 y 100 000 personas.');
    return repository.createEnterpriseBranch(payload, token, organizationId);
  }
  async function updateEnterpriseBranch(branch, action, token, organizationId) {
    if (!['primary','publication'].includes(action)) throw new Error('Acción de sede inválida.');
    return repository.updateEnterpriseBranch(branch, action, token, organizationId);
  }
  async function readWorkspaceSection(section, parameters, token, signal) {
    if (!['clients','metrics','coverage','paymentMethods','paymentLinks','branches'].includes(section)) throw new Error('No se puede consultar esta sección.');
    return repository.readWorkspaceSection(section, parameters, token, signal);
  }

  return Object.freeze({
    setFirstPassword: (...args) => repository.setFirstPassword(...args),
    revokeOtherSessions: (...args) => repository.revokeOtherSessions(...args),
    requestPasswordReset: (...args) => repository.requestPasswordReset(...args),
    confirmAccountPassword: (...args) => repository.confirmAccountPassword(...args),
    requestCredentialRecovery: (...args) => repository.requestCredentialRecovery(...args),
    listEnterpriseBranches: (...args) => repository.listEnterpriseBranches(...args),
    createEnterpriseBranch,
    updateEnterpriseBranch,
    readBranchManager: (...args) => repository.readBranchManager(...args),
    assignBranchManager: (...args) => repository.assignBranchManager(...args),
    listMembershipTransfers: (...args) => repository.listMembershipTransfers(...args),
    readPlanTransferPolicy: (...args) => repository.readPlanTransferPolicy(...args),
    updatePlanTransferPolicy: (id, body, organizationId, token) => {
      if (typeof body?.allowed !== 'boolean' || !Number.isInteger(body.expectedRevision) || body.expectedRevision < 0
          || !body.reason?.trim() || body.reason.length > 500) throw new Error('Indica la política y un motivo de hasta 500 caracteres.');
      return repository.updatePlanTransferPolicy(id, { ...body, reason: body.reason.trim() }, organizationId, token);
    },
    decideMembershipTransfer: (id, command, scope, token) => {
      if (!id || !['APROBADA', 'RECHAZADA'].includes(command?.status) || !command?.reason?.trim()
          || command.reason.trim().length > 500) {
        throw new Error('Indica la decisión y un motivo de hasta 500 caracteres.');
      }
      return repository.decideMembershipTransfer(id, { ...command, reason: command.reason.trim() }, scope, token);
    },
    listFinancialBreakdown: (...args) => repository.listFinancialBreakdown(...args),
    listReminderCommunications: (...args) => repository.listReminderCommunications(...args),
    getSystemHealth: (...args) => repository.getSystemHealth(...args),
    getAccessInvitation: (...args) => repository.getAccessInvitation(...args),
    resendAccessInvitation: (...args) => repository.resendAccessInvitation(...args),
    listAnnouncementDrafts: (...args) => repository.listAnnouncementDrafts(...args),
    createAnnouncementDraft: (...args) => repository.createAnnouncementDraft(...args),
    publishAnnouncementDraft: (...args) => repository.publishAnnouncementDraft(...args),
    readWorkspaceSection,
  });
}
