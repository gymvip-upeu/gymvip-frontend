import { assertRepository } from '../repository/contract.js';
import { ATTENDANCE_OPERATIONS } from '../repository/attendanceRepository.js';


/** Application actions depend only on the attendance port, never on HTTP or React. */
export function createAttendanceUseCases(repository) {
  assertRepository(repository, ATTENDANCE_OPERATIONS, 'attendance');

  return Object.freeze({
    getTerminalsApi: (...args) => repository.getTerminalsApi(...args),
    activateTerminalApi: (...args) => repository.activateTerminalApi(...args),
    deactivateTerminalApi: (...args) => repository.deactivateTerminalApi(...args),
    getTerminalChallengeApi: (...args) => repository.getTerminalChallengeApi(...args),
    getTerminalFeedApi: (...args) => repository.getTerminalFeedApi(...args),
    getAttendanceAgendaApi: (...args) => repository.getAttendanceAgendaApi(...args),
    exportAttendanceCsvApi: (...args) => repository.exportAttendanceCsvApi(...args),
  });
}
