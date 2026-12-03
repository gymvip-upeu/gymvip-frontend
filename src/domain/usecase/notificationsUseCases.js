import { assertRepository } from '../repository/contract.js';
import { NOTIFICATIONS_OPERATIONS } from '../repository/notificationsRepository.js';
export function createNotificationsUseCases(repository) {
  assertRepository(repository, NOTIFICATIONS_OPERATIONS, 'notifications');

  return Object.freeze({
    readSeenAlertIds: (...args) => repository.readSeenAlertIds(...args),
    writeSeenAlertIds: (...args) => repository.writeSeenAlertIds(...args),
  });
}
