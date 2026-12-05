import { assertRepository } from '../repository/contract.js';
import { STAFF_OPERATIONS } from '../repository/staffRepository.js';
import { validateStaffCreation } from '../model/validation/staffValidator.js';

/** Application actions depend only on the staff port, never on HTTP or React. */
export function createStaffUseCases(repository) {
  assertRepository(repository, STAFF_OPERATIONS, 'staff');
  const { listAccountsApi, createAccountApi, updateAccountRoleApi, updateStaffProfileApi, inactivateAccountApi } = repository;
async function fetchStaffAccounts(token = null, scope = {}) {
  return await listAccountsApi(token, scope);
}

async function createStaffAccount(accountData, token = null) {
  const errors = validateStaffCreation(accountData.email, accountData.password, accountData.role);
  if (errors.length > 0) {
    throw new Error(errors.join(' '));
  }

  const payload = {
    organizationId: accountData.organizationId || undefined,
    branchId: accountData.branchId || null,
    email: accountData.email.trim(),
    password: accountData.password,
    role: accountData.role,
    roles: [accountData.role],
    firstName: accountData.firstName?.trim() || null,
    lastName: accountData.lastName?.trim() || null,
    phone: accountData.phone?.trim() || null,
  };

  return await createAccountApi(payload, token);
}

async function modifyStaffRole(id, role, token = null) {
  return await updateAccountRoleApi(id, role, token);
}

async function modifyStaffProfile(id, profile, token = null) {
  return updateStaffProfileApi(id, {
    email: profile.email.trim(),
    firstName: profile.firstName.trim(),
    lastName: profile.lastName.trim(),
    phone: profile.phone.trim(),
  }, token);
}

async function inactivateStaffAccount(id, token = null) {
  return await inactivateAccountApi(id, token);
}
  return Object.freeze({
    listAccountsApi: (...args) => repository.listAccountsApi(...args),
    createAccountApi: (...args) => repository.createAccountApi(...args),
    updateAccountRoleApi: (...args) => repository.updateAccountRoleApi(...args),
    updateStaffProfileApi: (...args) => repository.updateStaffProfileApi(...args),
    inactivateAccountApi: (...args) => repository.inactivateAccountApi(...args),
    listRolesCatalogApi: (...args) => repository.listRolesCatalogApi(...args),
    listPermissionsCatalogApi: (...args) => repository.listPermissionsCatalogApi(...args),
    getStaffAuditHistoryApi: (...args) => repository.getStaffAuditHistoryApi(...args),
    getBranchesApi: (...args) => repository.getBranchesApi(...args),
    getPreferencesApi: (...args) => repository.getPreferencesApi(...args),
    updatePreferencesApi: (...args) => repository.updatePreferencesApi(...args),
    enrollMfaApi: (...args) => repository.enrollMfaApi(...args),
    verifyMfaApi: (...args) => repository.verifyMfaApi(...args),
    disableMfaApi: (...args) => repository.disableMfaApi(...args),
    listAssignableStaffRolesApi: (...args) => repository.listAssignableStaffRolesApi(...args),
    changePrivilegedStaffRoleApi: (...args) => repository.changePrivilegedStaffRoleApi(...args),
    fetchStaffAccounts,
    createStaffAccount,
    modifyStaffRole,
    modifyStaffProfile,
    inactivateStaffAccount,
  });
}
