import { assertRepository } from '../repository/contract.js';
import { REMINDER_OPERATIONS } from '../repository/reminderRepository.js';


/** Application actions depend only on the reminder port, never on HTTP or React. */
export function createReminderUseCases(repository) {
  assertRepository(repository, REMINDER_OPERATIONS, 'reminder');

  return Object.freeze({
    getReminderConfigApi: (...args) => repository.getReminderConfigApi(...args),
    updateReminderConfigApi: (...args) => repository.updateReminderConfigApi(...args),
    evaluateRemindersNowApi: (...args) => repository.evaluateRemindersNowApi(...args),
    getReminderCutsApi: (...args) => repository.getReminderCutsApi(...args),
    getReminderScheduleApi: (...args) => repository.getReminderScheduleApi(...args),
  });
}
