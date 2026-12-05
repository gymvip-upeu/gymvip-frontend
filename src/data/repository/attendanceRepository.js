import { assertRepository } from '../../domain/repository/contract.js';
import { ATTENDANCE_OPERATIONS } from '../../domain/repository/attendanceRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createAttendanceRepository(remote) {
  assertRepository(remote, ATTENDANCE_OPERATIONS, 'attendance');
  return Object.freeze(Object.fromEntries(ATTENDANCE_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
