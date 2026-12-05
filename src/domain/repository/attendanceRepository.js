/** Attendance port. Parameters/results retain the application contract; transport DTO parsing belongs to data/remote. */
export const ATTENDANCE_OPERATIONS = Object.freeze([
  "getTerminalsApi",
  "activateTerminalApi",
  "deactivateTerminalApi",
  "getTerminalChallengeApi",
  "getTerminalFeedApi",
  "getAttendanceAgendaApi",
  "exportAttendanceCsvApi"
]);
