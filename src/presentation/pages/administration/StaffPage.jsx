import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
// ==============================================================================
// GYM VIP — Pantalla: StaffPage (Personal, Roles RBAC, Permisos y Auditoría)
// ==============================================================================

import React, { useEffect, useMemo, useState } from 'react';
import { Alert as MuiAlert, Dialog, DialogActions, DialogContent, DialogTitle, Link, MenuItem, Stack, TextField, Typography } from '@mui/material';

import { useAuth } from '../../contexts/AuthContext.jsx';
import { useStaff } from '../../hooks/useStaff.js';
import { STAFF_ROLES, RETIRED_STAFF_ROLES, isCurrentStaffAccount, isPrivilegedStaffRole, ordinaryAssignableStaffRoles, validateOrdinaryStaffRole } from '../../../domain/model/validation/staffValidator.js';
import { hasPermission, resolveEffectivePermissions, isSuperAdminAccount } from '../../../domain/policy/permissionsService.js';
import { formatDate } from '../../../shared/utils/formatters.js';
import { Alert } from '../../components/common/Alert.jsx';
import { Badge } from '../../components/common/Badge.jsx';
import { Button } from '../../components/common/Button.jsx';
import { GuideHint } from '../../components/common/GuideHint.jsx';
import { Icon } from '../../components/common/Icons.jsx';
import { VipTabBar } from '../../components/common/VipTabBar.jsx';
import { LoadingState, EmptyState } from '../../components/feedback/LoadingState.jsx';
import StaffModal from '../../components/modals/StaffModal.jsx';
import CredentialRecoveryDialog from '../../components/common/CredentialRecoveryDialog.jsx';
import { IconButton, Tooltip } from '@mui/material';

const PAGE_SIZE = 6;

export default function StaffPage({ scope, onNavigate, contextSelector }) {
  const { changePrivilegedStaffRoleApi } = useApplicationServices().staff;
  const { listPlatformCompanyOptions } = useApplicationServices().platformContext;

  const { token, isAdmin, isGerente, user } = useAuth();
  const platform = isSuperAdminAccount(user);
  const contextReady = !platform || Boolean(scope?.organizationId);
  const canViewStaff = hasPermission(user, 'employees.read') || isAdmin() || (isGerente && isGerente());
  const canCreateStaff = hasPermission(user, 'employees.create');
  const canManageRoles = hasPermission(user, 'employees.assign_role');
  const canManagePrivilegedRoles = platform && !user?.mfaEnrollmentRequired;
  const organizationId = scope?.organizationId || '';
  const [companyCheck, setCompanyCheck] = useState(null);
  const [companyAttempt, retryCompanyCheck] = useState(0);
  const currentCompanyCheck = companyCheck?.token === token && companyCheck.organizationId === organizationId ? companyCheck : null;
  const companyState = currentCompanyCheck?.state || 'loading';
  const organizationAllowsCreation = !platform || companyState === 'active';

  useEffect(() => {
    if (!platform || !organizationId || !canCreateStaff) return;
    const controller = new AbortController();
    setCompanyCheck(null);
    listPlatformCompanyOptions(token, controller.signal).then(rows => {
      const company = rows.find(row => row.organizationId === organizationId);
      const state = company?.organizationStatus === 'ACTIVO' ? 'active'
        : company?.organizationStatus === 'PENDIENTE_ACTIVACION' ? 'pending'
          : company?.organizationStatus === 'INACTIVO' ? 'inactive' : 'unknown';
      if (!controller.signal.aborted) setCompanyCheck({ token, organizationId, state });
    }).catch(() => {
      if (!controller.signal.aborted) setCompanyCheck({ token, organizationId, state: 'unknown' });
    });
    return () => controller.abort();
  }, [platform, organizationId, canCreateStaff, token, listPlatformCompanyOptions, companyAttempt]);

  const {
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
    updateProfile,
    inactivateAccount,
  } = useStaff(token, canViewStaff && contextReady, scope);
  const operationalRoles = ordinaryAssignableStaffRoles(assignableRoles);

  const [privilegedTarget, setPrivilegedTarget] = useState(null);
  const [privilegedSubmitting, setPrivilegedSubmitting] = useState(false);
  const [privilegedError, setPrivilegedError] = useState(null);
  const [sectionTab, setSectionTab] = useState('directory');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [recoveryTarget, setRecoveryTarget] = useState(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState(null);
  const [inspectAccount, setInspectAccount] = useState(null);
  const [confirmInactivateAccount, setConfirmInactivateAccount] = useState(null);

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accounts.filter((acc) => {
      const fullName = [acc.firstName, acc.lastName].filter(Boolean).join(' ').toLowerCase();
      const roleName = acc.roles?.[0] || '';
      const matchesQ = !q || acc.email?.toLowerCase().includes(q) || fullName.includes(q) || (acc.phone || '').toLowerCase().includes(q);
      const matchesRole = roleFilter === 'ALL' || (acc.roles || []).includes(roleFilter);
      const matchesStatus = statusFilter === 'ALL' || acc.status === statusFilter;
      return matchesQ && matchesRole && matchesStatus && roleName !== 'CLIENTE';
    });
  }, [accounts, searchQuery, roleFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredAccounts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedAccounts = filteredAccounts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (!contextReady) return <div>
    {contextSelector}
    <Alert variant="info" message="Selecciona una empresa para consultar su personal y los roles autorizados." />
    {!contextSelector&&<Button onClick={() => onNavigate?.('platformDashboard')}>Elegir empresa</Button>}
  </div>;

  if (!canViewStaff) {
    return null;
  }

  const handleCreateSuccess = (newAccount) => {
    setIsCreateOpen(false);
    setSuccessToast(`¡Cuenta de personal "${newAccount.email}" creada con éxito!`);
    loadAccounts();
  };

  const handleConfirmInactivate = async () => {
    if (!confirmInactivateAccount) return;
    await inactivateAccount(confirmInactivateAccount);
    setConfirmInactivateAccount(null);
  };

  const handleUpdateProfile = async (event) => {
    event.preventDefault();
    if (!editingProfile) return;
    if (canManageRoles && editingProfile.role !== editingProfile.originalRole) {
      const roleError = validateOrdinaryStaffRole(editingProfile.role, assignableRoles, editingProfile.roles);
      if (roleError) { setError(roleError); return; }
    }
    const ok = await updateProfile(
      editingProfile.id,
      editingProfile,
      canManageRoles ? editingProfile.role : null,
      editingProfile.originalRole
    );
    if (ok) setEditingProfile(null);
  };

  const handlePrivilegedChange = async (event) => {
    event.preventDefault();
    if (privilegedSubmitting) return;
    const fields = new FormData(event.currentTarget);
    const role = String(fields.get('role'));
    const roleKey = isPrivilegedStaffRole(role, rolesCatalog) ? 'targetRole' : 'replacementRole';
    setPrivilegedError(null);
    setPrivilegedSubmitting(true);
    try {
      await changePrivilegedStaffRoleApi({
        accountId: privilegedTarget.id,
        [roleKey]: role,
        currentPassword: fields.get('currentPassword'),
        mfaCode: fields.get('mfaCode'),
        reason: String(fields.get('reason')).trim(),
      }, token);
      setPrivilegedTarget(null);
      setSuccessToast('Rol actualizado. Se cerraron las sesiones del colaborador.');
      loadAccounts();
    } catch (err) {
      setPrivilegedError(err.message);
    } finally {
      setPrivilegedSubmitting(false);
    }
  };

  return (
    <div className="staff-page" style={{ maxWidth: '1160px', margin: '0 auto' }}>
      {contextSelector}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 800, margin: '0 0 6px 0', color: 'var(--color-text-primary)' }}>
            Personal, Roles y Permisos RBAC
          </h1>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '14px', margin: 0 }}>
            Jerarquía organizacional (Plataforma → Empresa → Sede), protección de superusuarios y auditoría de accesos.
          </p>
        </div>

        {canCreateStaff && operationalRoles.length > 0 && (
          <Button variant="primary" disabled={!organizationAllowsCreation}
            aria-describedby={platform && !organizationAllowsCreation ? 'staff-company-availability' : undefined}
            onClick={() => setIsCreateOpen(true)} style={{ minHeight: '44px', fontSize: '14px' }}>
            <Icon name="plus" size={16} />
            <span>Nuevo Colaborador</span>
          </Button>
        )}
      </div>

      {platform && canCreateStaff && !organizationAllowsCreation && (
        <MuiAlert id="staff-company-availability" severity={companyState === 'loading' ? 'info' : 'warning'} sx={{ mb: 2 }}>
          <Stack sx={{ gap: 1.5 }}>
            <Typography variant="body2">
              {companyState === 'loading' ? 'Consultando el estado de la empresa antes de habilitar el alta de personal…'
                : companyState === 'pending' ? 'La empresa seleccionada está pendiente de activación. Su contacto debe completar la activación antes de registrar colaboradores.'
                  : companyState === 'inactive' ? 'La empresa seleccionada está inactiva. No se pueden registrar colaboradores en ella.'
                    : 'No se pudo confirmar el estado de la empresa seleccionada. Vuelve a consultarlo antes de registrar colaboradores.'}
            </Typography>
            {companyState === 'pending' && onNavigate && <Button variant="secondary" style={{ alignSelf: 'flex-start' }} onClick={() => onNavigate('platformRequests')}>Revisar activación</Button>}
            {companyState === 'inactive' && onNavigate && <Button variant="secondary" style={{ alignSelf: 'flex-start' }} onClick={() => onNavigate('platformDashboard')}>Revisar empresa</Button>}
            {companyState === 'unknown' && <Button variant="secondary" style={{ alignSelf: 'flex-start' }} onClick={() => retryCompanyCheck(attempt => attempt + 1)}>Reintentar</Button>}
          </Stack>
        </MuiAlert>
      )}

      <GuideHint
        title="Control granular y protección de administradores"
        description="Ningún usuario puede autoinactivarse ni autodegradarse. Cambiar el correo o rol revoca de inmediato las sesiones activas previas."
      />
      {canManagePrivilegedRoles && <Alert variant="info" message="El alta y la edición ordinaria ofrecen roles operativos. Para asignar o retirar un rol privilegiado, usa Privilegios en el colaborador; requiere tu contraseña, el código de tu app autenticadora y un motivo. El alta empresarial mantiene su proceso dedicado." />}

      <div style={{ marginBottom: '20px' }}>
        <VipTabBar
          tabs={[
            { id: 'directory', label: `Nómina de Personal (${loading ? '…' : accountsError ? 'no disponible' : filteredAccounts.length})`, icon: 'users' },
            { id: 'rbac', label: 'Roles y Permisos RBAC', icon: 'shield-check', badge: String(rolesCatalog.length || STAFF_ROLES.length) },
            { id: 'audit', label: `Historial de Cambios (${auditError ? 'no disponible' : auditEvents.length})`, icon: 'activity' },
          ]}
          activeTab={sectionTab}
          onChange={setSectionTab}
          ariaLabel="Secciones de personal y roles"
        />
      </div>

      {sectionTab === 'audit' && auditError && <MuiAlert severity="error" sx={{ mb: 2 }}>
        <Stack sx={{ gap: 1.5, alignItems: 'flex-start' }}>
          <Typography variant="body2">{auditError}</Typography>
          <Button variant="secondary" onClick={loadAccounts} disabled={loading}><Icon name="refresh" size={16} />Reintentar historial</Button>
        </Stack>
      </MuiAlert>}
      {successToast && <Alert variant="success" message={successToast} onClose={() => setSuccessToast(null)} />}
      {error && <Alert variant="danger" message={error} onClose={() => setError(null)} />}
      {sectionTab === 'directory' && accountsError && <MuiAlert severity="error" sx={{ mb: 2 }}>
        <Stack sx={{ gap: 1.5, alignItems: 'flex-start' }}>
          <Typography variant="body2">{accountsError}</Typography>
          <Button variant="secondary" onClick={loadAccounts} disabled={loading}><Icon name="refresh" size={16} />Reintentar nómina</Button>
        </Stack>
      </MuiAlert>}

      {sectionTab === 'directory' && (
        <>
          <div className="card" style={{ padding: '16px', marginBottom: '16px', display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="search"
              className="form-input"
              placeholder="Buscar por nombre, correo o teléfono…"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
              style={{ flex: '1 1 260px', minWidth: '220px' }}
              aria-label="Buscar colaborador"
            />
            <select
              className="form-select"
              value={roleFilter}
              onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
              style={{ minWidth: '180px' }}
              aria-label="Filtrar por rol"
            >
              <option value="ALL">Todos los roles</option>
              {[...STAFF_ROLES, ...RETIRED_STAFF_ROLES].map((r) => (
                <option key={r.value} value={r.value}>{r.value}</option>
              ))}
            </select>
            <select
              className="form-select"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              style={{ minWidth: '150px' }}
              aria-label="Filtrar por estado"
            >
              <option value="ALL">Todos los estados</option>
              <option value="ACTIVO">ACTIVO</option>
              <option value="INACTIVO">INACTIVO</option>
            </select>
          </div>

          {platform&&<Typography variant="body2" color="text.secondary" sx={{display:{xs:'block',md:'none'},mb:1}}>Desliza horizontalmente el directorio para consultar roles y acciones de cada colaborador.</Typography>}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            {loading ? (
              <LoadingState message="Consultando nómina de colaboradores…" />
            ) : accountsError && pagedAccounts.length === 0 ? null : pagedAccounts.length === 0 ? (
              <EmptyState title="Sin resultados" subtitle="No hay colaboradores que coincidan con los filtros actuales." />
            ) : (
              <div style={{ overflowX: 'auto' }} tabIndex={platform?0:undefined} role={platform?'region':undefined} aria-label={platform?'Directorio de personal y acciones':undefined}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Colaborador</th>
                      <th>Rol Asignado</th>
                      <th>MFA / Seguridad</th>
                      <th>Estado</th>
                      <th>Alta</th>
                      <th style={{ textAlign: 'right' }}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedAccounts.map((acc) => {
                      const isCurrent = isCurrentStaffAccount(user, acc);
                      const isActive = acc.status === 'ACTIVO';
                      const roleName = acc.roles?.[0] || 'RECEPCION';
                      const initial = acc.email ? acc.email.charAt(0).toUpperCase() : 'C';
                      const isPrivileged = acc.roles?.some(role => isPrivilegedStaffRole(role, rolesCatalog));

                      return (
                        <tr key={acc.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <div
                                style={{
                                  width: '34px', height: '34px', borderRadius: 'var(--radius-full)',
                                  background: 'var(--color-surface-elevated)', border: '1px solid var(--color-border)',
                                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                                  fontSize: '13px', fontWeight: 700,
                                  color: isPrivileged ? 'var(--color-gold)' : 'var(--color-text-secondary)',
                                  flexShrink: 0,
                                }}
                                aria-hidden="true"
                              >
                                {initial}
                              </div>
                              <div>
                                <strong style={{ color: 'var(--color-text-primary)' }}>
                                  {[acc.firstName, acc.lastName].filter(Boolean).join(' ') || acc.email}
                                </strong>
                                {(acc.firstName || acc.lastName) && (
                                  <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>{acc.email}</div>
                                )}
                                {isCurrent && (
                                  <Badge variant="gold" style={{ marginLeft: '6px', fontSize: '10px', padding: '2px 6px' }}>
                                    Tu Sesión
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </td>
                          <td>
                            <Badge variant={isPrivileged ? 'gold' : 'neutral'}>{[...STAFF_ROLES, ...RETIRED_STAFF_ROLES].find((role) => role.value === roleName)?.label ?? roleName}</Badge>
                          </td>
                          <td>
                            <Badge variant={acc.mfaEnabled ? 'success' : 'neutral'}>
                              {acc.mfaEnabled ? 'TOTP Activo' : 'Sin MFA'}
                            </Badge>
                          </td>
                          <td>
                            <Badge variant={isActive ? 'success' : 'neutral'}>{acc.status}</Badge>
                          </td>
                          <td>
                            <span style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>{formatDate(acc.createdAt)}</span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                              {isCurrent && onNavigate && <Button variant="secondary" onClick={() => onNavigate('profile')}>Mi perfil</Button>}
                              {!isCurrent && isActive && acc.roles?.every(role => assignableRoles.some(allowed => allowed.code === role || role === 'GERENTE' && allowed.code === 'GERENTE_GENERAL')) && (
                                <Tooltip title="Enviar enlace de recuperación"><IconButton color="primary" aria-label={`Ayudar a recuperar acceso de ${acc.email}`} onClick={() => setRecoveryTarget({id:acc.id,label:acc.email,kind:'staff',organizationId:scope?.organizationId,branchId:scope?.branchId})}><Icon name="refresh" size={18} /></IconButton></Tooltip>
                              )}
                              {!isCurrent && isActive && canManagePrivilegedRoles && (
                                <Button variant="secondary" onClick={() => {
                                  setPrivilegedError(null);
                                  setPrivilegedTarget(acc);
                                }}>
                                  Privilegios
                                </Button>
                              )}
                              <button
                                type="button"
                                className="btn-action-icon"
                                title="Ver permisos efectivos"
                                aria-label={`Ver permisos efectivos de ${[acc.firstName, acc.lastName].filter(Boolean).join(' ') || acc.email}`}
                                onClick={() => setInspectAccount(acc)}
                              >
                                <Icon name="shield-check" size={16} color="var(--color-gold)" />
                              </button>
                              <button
                                type="button"
                                className="btn-action-icon"
                                title="Editar perfil y rol"
                                aria-label={`Editar perfil y rol de ${[acc.firstName, acc.lastName].filter(Boolean).join(' ') || acc.email}`}
                                onClick={() => setEditingProfile({
                                  id: acc.id,
                                  email: acc.email,
                                  firstName: acc.firstName || '',
                                  lastName: acc.lastName || '',
                                  phone: acc.phone || '',
                                  role: roleName,
                                  originalRole: roleName,
                                  roles: acc.roles || [],
                                  isCurrent,
                                })}
                              >
                                <Icon name="edit" size={16} color="var(--color-text-secondary)" />
                              </button>
                              {isActive && (
                                <Button
                                  variant="secondary"
                                  disabled={isCurrent}
                                  title={isCurrent ? 'No puedes autoinactivar tu propia cuenta' : 'Revocar acceso'}
                                  onClick={() => setConfirmInactivateAccount(acc)}
                                  style={{ fontSize: '12px', padding: '5px 10px', minHeight: '32px', color: 'var(--color-danger)' }}
                                >
                                  Inactivar
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '14px' }}>
              <span style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                Página {safePage} de {totalPages}
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <Button variant="secondary" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                  Anterior
                </Button>
                <Button variant="secondary" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                  Siguiente
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {sectionTab === 'rbac' && (
        <div style={{ display: 'grid', gap: '16px' }}>
          <div className="card" style={{ padding: '20px' }}>
            <h2 style={{ margin: '0 0 8px 0', fontSize: '17px', fontWeight: 700 }}>Catálogo de Roles Empresariales</h2>
            <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: 'var(--color-text-secondary)' }}>
              Diferencia responsabilidades entre plataforma SaaS, empresa contratante, sede operativa y autoservicio móvil.
            </p>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Rol</th>
                    <th>Nivel</th>
                    <th>Estado</th>
                    <th>Privilegiado</th>
                    <th>Descripción y Permisos</th>
                  </tr>
                </thead>
                <tbody>
                  {(rolesCatalog.length > 0 ? rolesCatalog : STAFF_ROLES.map((r) => ({
                    code: r.value, displayName: r.label, level: r.level, privileged: r.privileged,
                    implementedInProduct: true, defaultPermissions: resolveEffectivePermissions({ roles: [r.value] }),
                  }))).map((r) => (
                    <tr key={r.code}>
                      <td><strong>{r.code}</strong></td>
                      <td><Badge variant="neutral">{r.level}</Badge></td>
                      <td>
                        <Badge variant={r.implementedInProduct ? 'success' : 'neutral'}>
                          {r.implementedInProduct ? 'Activo' : 'Roadmap'}
                        </Badge>
                      </td>
                      <td>{r.privileged ? <Badge variant="gold">Crítico</Badge> : 'Estándar'}</td>
                      <td>
                        <div style={{ fontSize: '13px', marginBottom: '4px' }}>{r.displayName}</div>
                        <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                          {(r.defaultPermissions || []).length} permisos asignados
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {permissionsCatalog.length > 0 && (
            <div className="card" style={{ padding: '20px' }}>
              <h2 style={{ margin: '0 0 12px 0', fontSize: '17px', fontWeight: 700 }}>Matriz de Permisos Granulares</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '10px' }}>
                {permissionsCatalog.map((perm) => (
                  <div key={perm.code} style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--color-border)', background: 'var(--color-bg-elevated)' }}>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-gold)' }}>{perm.code}</div>
                    <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginBottom: '4px' }}>{perm.module} · {perm.action}</div>
                    <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>{perm.description}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {sectionTab === 'audit' && (
        <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
          {loading ? <LoadingState message="Consultando historial de cambios…" /> : auditError && auditEvents.length === 0 ? null : auditEvents.length === 0 ? (
            <EmptyState title="Sin eventos recientes" subtitle="Los cambios en cuentas, roles y MFA aparecerán aquí." />
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Actor</th>
                    <th>Acción</th>
                    <th>Detalle</th>
                  </tr>
                </thead>
                <tbody>
                  {auditEvents.map((ev) => (
                    <tr key={ev.id}>
                      <td style={{ whiteSpace: 'nowrap', fontSize: '12px' }}>{formatDate(ev.timestampUtc)}</td>
                      <td style={{ fontSize: '13px' }}>{ev.actorEmail || 'sistema'}</td>
                      <td><Badge variant="gold">{ev.action}</Badge></td>
                      <td style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>{ev.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <Dialog
        open={Boolean(privilegedTarget)}
        onClose={() => { if (!privilegedSubmitting) setPrivilegedTarget(null); }}
        fullWidth
        maxWidth="xs"
      >
        {privilegedTarget && (
          <form onSubmit={handlePrivilegedChange}>
            <DialogTitle>Modificar privilegios</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                <strong>{privilegedTarget.email}</strong>
                <TextField select label="Rol de destino" name="role" required defaultValue="">
                  {(privilegedTarget.roles?.some((role) => isPrivilegedStaffRole(role, rolesCatalog))
                    ? rolesCatalog.filter(({ code }) => code !== 'CLIENTE' && !privilegedTarget.roles.includes(code))
                    : rolesCatalog.filter(({ code }) => isPrivilegedStaffRole(code, rolesCatalog))
                  ).map(({ code, displayName }) => <MenuItem key={code} value={code}>{displayName}</MenuItem>)}
                </TextField>
                <TextField label="Motivo del cambio" name="reason" required multiline minRows={2}
                  slotProps={{ htmlInput: { minLength: 8, maxLength: 400 } }} />
                <TextField label="Tu contraseña actual" name="currentPassword" type="password"
                  autoComplete="current-password" required />
                <TextField label="Código de tu app autenticadora" name="mfaCode" required
                  helperText="Ingresa el código vigente de 6 dígitos de la app autenticadora vinculada a tu cuenta (por ejemplo, Google Authenticator, Microsoft Authenticator o Authy). No se envía por correo ni SMS."
                  slotProps={{ htmlInput: { inputMode: 'numeric', autoComplete: 'one-time-code', pattern: '[0-9]{6}' } }} />
                <Typography variant="body2" color="text.secondary">
                  Si aún no configuraste MFA, actívalo en Mi perfil → Verificación en dos pasos antes de modificar privilegios.
                </Typography>
                {onNavigate && <Link component="button" type="button" disabled={privilegedSubmitting}
                  sx={{ alignSelf: 'flex-start', textAlign: 'left' }}
                  onClick={() => { setPrivilegedTarget(null); onNavigate('profile'); }}>
                  Configurar MFA en mi perfil
                </Link>}
                {privilegedError && <Alert variant="danger" message={privilegedError} />}
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button type="button" variant="secondary" disabled={privilegedSubmitting} onClick={() => setPrivilegedTarget(null)}>Cancelar</Button>
              <Button type="submit" variant="primary" disabled={privilegedSubmitting}>Confirmar cambio</Button>
            </DialogActions>
          </form>
        )}
      </Dialog>

      {isCreateOpen && organizationAllowsCreation && (
        <StaffModal scope={scope} token={token} assignableRoles={operationalRoles} onClose={() => setIsCreateOpen(false)} onSuccess={handleCreateSuccess} />
      )}

      {recoveryTarget && <CredentialRecoveryDialog key={`${token}:${scope?.organizationId}:${scope?.branchId}:${recoveryTarget.id}`} target={recoveryTarget} onClose={() => setRecoveryTarget(null)} />}
      {/* Editar Usuario + Cambiar Rol integrado */}
      {editingProfile && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="staff-edit-title">
          <form className="modal-content" style={{ maxWidth: '500px', padding: '28px' }} onSubmit={handleUpdateProfile}>
            <h3 id="staff-edit-title" style={{ marginTop: 0 }}>Editar Colaborador y Rol</h3>
            {[
              ['firstName', 'Nombres', 'text'],
              ['lastName', 'Apellidos', 'text'],
              ['phone', 'Teléfono', 'tel'],
              ['email', 'Correo institucional', 'email'],
            ].map(([field, label, type]) => (
              <div className="form-group" key={field}>
                <label className="form-label" htmlFor={`staff-edit-${field}`}>{label}</label>
                <input
                  id={`staff-edit-${field}`}
                  className="form-input"
                  type={type}
                  maxLength={field === 'email' ? 150 : field === 'phone' ? 30 : 120}
                  required={field === 'email'}
                  value={editingProfile[field]}
                  onChange={(event) => setEditingProfile({ ...editingProfile, [field]: event.target.value })}
                />
              </div>
            ))}

            {canManageRoles && (
              <div className="form-group" style={{ marginTop: '12px' }}>
                <label className="form-label" htmlFor="staff-edit-role">Rol Asignado</label>
                <select
                  id="staff-edit-role"
                  className="form-select"
                  value={editingProfile.role}
                  disabled={editingProfile.isCurrent || editingProfile.roles.some(role => isPrivilegedStaffRole(role, rolesCatalog)) || (!operationalRoles.some(({ code }) => code === editingProfile.originalRole) && !RETIRED_STAFF_ROLES.some(({ value }) => value === editingProfile.originalRole))}
                  onChange={(e) => setEditingProfile({ ...editingProfile, role: e.target.value })}
                >
                  {!operationalRoles.some(({ code }) => code === editingProfile.role) && (
                    <option value={editingProfile.role}>{editingProfile.role}</option>
                  )}
                  {operationalRoles.map((r) => (
                    <option key={r.code} value={r.code}>{r.displayName}</option>
                  ))}
                </select>
                {editingProfile.roles.some(role => isPrivilegedStaffRole(role, rolesCatalog)) && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Este rol se cambia desde Privilegios con la verificación adicional de Root.</Typography>}
                {editingProfile.isCurrent && (
                  <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                    Por seguridad, tu propio rol no puede degradarse desde esta sesión.
                  </p>
                )}
              </div>
            )}

            <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
              Cambiar correo o rol revoca las sesiones activas del colaborador.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px' }}>
              <Button type="button" variant="secondary" onClick={() => setEditingProfile(null)} disabled={actionSubmitting}>Cancelar</Button>
              <Button type="submit" variant="primary" disabled={actionSubmitting}>{actionSubmitting ? 'Guardando…' : 'Guardar cambios'}</Button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Vista de Detalle y Permisos Efectivos */}
      {inspectAccount && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="staff-perms-title">
          <div className="modal-content" style={{ maxWidth: '580px', padding: '28px' }}>
            <h3 id="staff-perms-title" style={{ marginTop: 0 }}>Permisos Efectivos — {inspectAccount.email}</h3>
            <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
              Roles: <strong>{(inspectAccount.roles || []).join(', ')}</strong> · Estado: <strong>{inspectAccount.status}</strong>
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', maxHeight: '280px', overflowY: 'auto', margin: '16px 0' }}>
              {resolveEffectivePermissions(inspectAccount).map((perm) => (
                <Badge key={perm} variant="neutral">{perm}</Badge>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button variant="primary" onClick={() => setInspectAccount(null)}>Cerrar</Button>
            </div>
          </div>
        </div>
      )}

      {confirmInactivateAccount && (
        <div className="modal-overlay" role="dialog" aria-modal="true">
          <div className="modal-content" style={{ maxWidth: '440px', padding: '28px' }}>
            <h3 style={{ fontSize: 'var(--font-size-lg)', fontWeight: 700, margin: '0 0 12px 0' }}>Confirmar Inactivación de Cuenta</h3>
            <p style={{ color: 'var(--color-text-secondary)', fontSize: '14px', lineHeight: 1.5 }}>
              ¿Estás seguro de revocar el acceso a <strong>&ldquo;{confirmInactivateAccount.email}&rdquo;</strong>? Se cerrarán todas sus sesiones y quedará registrado en auditoría.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '24px' }}>
              <Button variant="secondary" onClick={() => setConfirmInactivateAccount(null)} disabled={actionSubmitting}>Cancelar</Button>
              <Button variant="danger" onClick={handleConfirmInactivate} disabled={actionSubmitting}>
                {actionSubmitting ? 'Inactivando…' : 'Inactivar Cuenta'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
