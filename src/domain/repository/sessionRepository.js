/** Session port: persistence and legacy cleanup are replaceable outside React. */
export const SESSION_OPERATIONS = Object.freeze([
  "registerUnauthorizedHandler",
  "setOperationalRequestScope",
  "sessionHasEnded",
  "readCurrentSession",
  "saveCurrentSession",
  "clearCurrentSession",
  "takeLegacySessionToken",
  "recordSessionActivity"
]);
