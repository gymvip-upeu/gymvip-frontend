import { useApplicationServices } from '../contexts/ApplicationContext.jsx';
// ==============================================================================
// GYM VIP — Hook de Gestión de Personal, Roles RBAC y Auditoría (HU-04 / Enterprise)
// ==============================================================================

import { useState, useEffect, useCallback } from 'react';


import { isStaffAccount } from '../../domain/policy/permissionsService.js';

export function useStaff(token, canManageStaff, scope = {}) {
  const { fetchStaffAccounts, listRolesCatalogApi, listPermissionsCatalogApi, getStaffAuditHistoryApi, listAssignableStaffRolesApi, modifyStaffRole, inactivateStaffAccount, modifyStaffProfile } = useApplicationServices().staff;

  const organizationId = scope?.organizationId || '';
  const branchId = scope?.branchId || '';
  const [assignableRoles, setAssignableRoles] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [rolesCatalog, setRolesCatalog] = useState([]);
  const [permissionsCatalog, setPermissionsCatalog] = useState([]);
  const [auditEvents, setAuditEvents] = useState([]);
  const [auditError, setAuditError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [accountsError, setAccountsError] = useState(null);
  const [successToast, setSuccessToast] = useState(null);
  const [actionSubmitting, setActionSubmitting] = useState(false);

  const loadAccounts = useCallback(async () => {
    if (!canManageStaff) return;
    setLoading(true);
    setError(null);
    setAccountsError(null);
    try {
      const [data, roles, perms, audit, delegable] = await Promise.all([
        fetchStaffAccounts(token, { organizationId, branchId })
          .then(data => ({ data, error: null })).catch(reason => ({ data: [], error: reason.message || 'No se pudo consultar la nómina de personal.' })),
        listRolesCatalogApi(token).catch(() => []),
        listPermissionsCatalogApi(token).catch(() => []),
        getStaffAuditHistoryApi(token, null, { organizationId, branchId })
          .then(data => ({ data, error: '' })).catch(reason => ({ data: [], error: reason.message })),
        listAssignableStaffRolesApi(token).catch(() => []),
      ]);
      setAssignableRoles(Array.isArray(delegable) ? delegable : []);
      setAccountsError(data.error);
      if (!data.error) setAccounts(Array.isArray(data.data) ? data.data.filter(isStaffAccount) : []);
      setRolesCatalog(Array.isArray(roles) ? roles : []);
      setPermissionsCatalog(Array.isArray(perms) ? perms : []);
      setAuditEvents(Array.isArray(audit.data) ? audit.data : []);
      setAuditError(audit.error);
    } catch (err) {
      setAccountsError(err.message || 'No se pudo consultar la nómina de personal.');
    } finally {
      setLoading(false);
    }
  }, [canManageStaff, token, organizationId, branchId]);

  useEffect(() => {
    if (canManageStaff) {
      loadAccounts();
    }
  }, [canManageStaff, loadAccounts]);

  const updateRole = async (accountId, role, email) => {
    setActionSubmitting(true);
    setError(null);
    try {
      await modifyStaffRole(accountId, role, token);
      setSuccessToast(`Rol de "${email}" actualizado a ${role}.`);
      await loadAccounts();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setActionSubmitting(false);
    }
  };

  const inactivateAccount = async (account) => {
    if (!account) return false;
    setActionSubmitting(true);
    setError(null);
    try {
      await inactivateStaffAccount(account.id, token);
      setSuccessToast(`Cuenta de "${account.email}" ha sido inactivada.`);
      await loadAccounts();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setActionSubmitting(false);
    }
  };

  const updateProfile = async (accountId, profile, newRole = null, originalRole = null) => {
    setActionSubmitting(true);
    setError(null);
    try {
      await modifyStaffProfile(accountId, profile, token);
      if (newRole && newRole !== originalRole) {
        await modifyStaffRole(accountId, newRole, token);
      }
      setSuccessToast('Datos y rol del colaborador actualizados.');
      await loadAccounts();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setActionSubmitting(false);
    }
  };

  return {
    accounts,
    assignableRoles,
    rolesCatalog,
    permissionsCatalog,
    auditEvents,
    auditError,
    loading,
    error,
    accountsError,
    setError,
    successToast,
    setSuccessToast,
    actionSubmitting,
    loadAccounts,
    updateRole,
    updateProfile,
    inactivateAccount,
  };
}

export default useStaff;
