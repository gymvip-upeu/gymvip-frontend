/** Staff port. Parameters/results retain the application contract; transport DTO parsing belongs to data/remote. */
export const STAFF_OPERATIONS = Object.freeze([
  "listAccountsApi",
  "createAccountApi",
  "updateAccountRoleApi",
  "updateStaffProfileApi",
  "inactivateAccountApi",
  "listRolesCatalogApi",
  "listPermissionsCatalogApi",
  "getStaffAuditHistoryApi",
  "getBranchesApi",
  "getPreferencesApi",
  "updatePreferencesApi",
  "enrollMfaApi",
  "verifyMfaApi",
  "disableMfaApi",
  "listAssignableStaffRolesApi",
  "changePrivilegedStaffRoleApi"
]);
