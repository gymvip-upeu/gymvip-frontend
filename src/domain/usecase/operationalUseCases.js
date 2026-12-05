import { assertRepository } from '../repository/contract.js';
import { OPERATIONAL_OPERATIONS } from '../repository/operationalRepository.js';
export function createOperationalUseCases(repository) {
  assertRepository(repository, OPERATIONAL_OPERATIONS, 'operational');

  async function createEnterpriseBranch(payload, token, organizationId) {
    if (['name','city','district','address'].some(key => !String(payload?.[key] || '').trim())) throw new Error('Complete los campos obligatorios de la sede.');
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
