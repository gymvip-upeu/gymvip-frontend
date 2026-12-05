/** Operational application port: named capabilities, no raw HTTP response. */
export const OPERATIONAL_OPERATIONS = Object.freeze([
  "setFirstPassword",
  "revokeOtherSessions",
  "requestPasswordReset",
  "confirmAccountPassword",
  "requestCredentialRecovery",
  "listEnterpriseBranches",
  "createEnterpriseBranch",
  "updateEnterpriseBranch",
  "readBranchManager",
  "assignBranchManager",
  "listFinancialBreakdown",
  "listReminderCommunications",
  "getSystemHealth",
  "getAccessInvitation",
  "resendAccessInvitation",
  "listAnnouncementDrafts",
  "createAnnouncementDraft",
  "publishAnnouncementDraft",
  "readWorkspaceSection"
]);
