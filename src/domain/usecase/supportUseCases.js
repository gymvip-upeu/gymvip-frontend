import { assertRepository } from '../repository/contract.js';
import { SUPPORT_OPERATIONS } from '../repository/supportRepository.js';


/** Application actions depend only on the support port, never on HTTP or React. */
export function createSupportUseCases(repository) {
  assertRepository(repository, SUPPORT_OPERATIONS, 'support');

  return Object.freeze({
    listSupportTickets: (...args) => repository.listSupportTickets(...args),
    getSupportTicket: (...args) => repository.getSupportTicket(...args),
    createSupportTicket: (...args) => repository.createSupportTicket(...args),
    replySupportTicket: (...args) => repository.replySupportTicket(...args),
    changeSupportTicketStatus: (...args) => repository.changeSupportTicketStatus(...args),
    uploadSupportAttachment: (...args) => repository.uploadSupportAttachment(...args),
    downloadSupportAttachment: (...args) => repository.downloadSupportAttachment(...args),
    updateSupportTicket: (...args) => repository.updateSupportTicket(...args),
    deleteSupportTicket: (...args) => repository.deleteSupportTicket(...args),
  });
}
