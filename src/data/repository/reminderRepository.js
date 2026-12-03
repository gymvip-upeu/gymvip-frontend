import { assertRepository } from '../../domain/repository/contract.js';
import { REMINDER_OPERATIONS } from '../../domain/repository/reminderRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createReminderRepository(remote) {
  assertRepository(remote, REMINDER_OPERATIONS, 'reminder');
  return Object.freeze(Object.fromEntries(REMINDER_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
