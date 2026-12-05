/** Telemetry application port: named capabilities, no raw HTTP response. */
export const TELEMETRY_OPERATIONS = Object.freeze([
  "initSentry",
  "syncSentryConsent",
  "setSentryUser",
  "clearSentryUser",
  "addSentryBreadcrumb",
  "captureSentryException",
  "triggerSentryTestVerification"
]);
