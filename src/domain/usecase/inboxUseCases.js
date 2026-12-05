import { assertRepository } from '../repository/contract.js';
import { INBOX_OPERATIONS } from '../repository/inboxRepository.js';


/** Application actions depend only on the inbox port, never on HTTP or React. */
export function createInboxUseCases(repository) {
  assertRepository(repository, INBOX_OPERATIONS, 'inbox');

  return Object.freeze({
    listInbox: (...args) => repository.listInbox(...args),
    getInboxUnreadCount: (...args) => repository.getInboxUnreadCount(...args),
    markInboxRead: (...args) => repository.markInboxRead(...args),
  });
}
