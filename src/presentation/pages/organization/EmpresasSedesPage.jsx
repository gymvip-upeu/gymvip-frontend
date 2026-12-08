import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
// ==============================================================================
// GYM VIP — Pantalla: EmpresasSedesPage (Empresas, Gimnasios y Sedes Multi-Sucursal)
// Consume /api/v1/enterprise/gyms y /api/v1/enterprise/branches (EMP-01)
// ==============================================================================

import React, { useCallback, useEffect, useState } from 'react';
import { Button as MuiButton, Stack } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { hasPermission, isSuperAdminAccount } from '../../../domain/policy/permissionsService.js';
import { Alert } from '../../components/common/Alert.jsx';
import { Badge } from '../../components/common/Badge.jsx';
import { Button } from '../../components/common/Button.jsx';
import { Icon } from '../../components/common/Icons.jsx';
import { LoadingState, EmptyState } from '../../components/feedback/LoadingState.jsx';
import PlatformCompaniesPanel from '../platform/PlatformCompaniesPanel.jsx';
import BranchManagerDialog from './BranchManagerDialog.jsx';
import BranchRegistrationForm from './BranchRegistrationForm.jsx';
import BusinessProfileEditor from './BusinessProfileEditor.jsx';
import { canReadBusinessProfile } from '../../../domain/policy/businessProfilePolicy.js';

export default function EmpresasSedesPage({ scope = {}, onNavigate, contextSelector, onOpenCompany }) {
  const { listEnterpriseBranches, createEnterpriseBranch, updateEnterpriseBranch } = useApplicationServices().operational;

  const { token, user } = useAuth();
  const platform = isSuperAdminAccount(user);
  const organizationId = scope.organizationId || (platform ? '' : user?.organizationId) || '';
  const requiresCompany = platform && !organizationId;
  const canManage = !requiresCompany && hasPermission(user, 'branches.manage');
  const query = organizationId ? '?' + new URLSearchParams({ organizationId }) : '';
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [managerBranch, setManagerBranch] = useState(null);
  const managerContext = JSON.stringify([user?.id, token, organizationId, scope.branchId]);
  const [submitting, setSubmitting] = useState(false);

  const loadEnterprise = useCallback(async (signal) => {
    if (requiresCompany) { setBranches([]); setLoading(false); return; }
    setLoading(true);
    setError('');
    try {
      const data = await listEnterpriseBranches(token, { organizationId, signal });
      if (!signal?.aborted) setBranches(data);
    } catch (e) {
      if (!signal?.aborted) setError(e.message || 'No se pudieron consultar las organizaciones y sedes.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [token, organizationId, query, requiresCompany]);

  useEffect(() => {
    const controller = new AbortController();
    loadEnterprise(controller.signal);
    return () => controller.abort();
  }, [loadEnterprise]);

  const handleCreateBranch = async (payload) => {
    if (requiresCompany || submitting || !canManage) return;
    setSubmitting(true);
    setError('');
    try {
      const created = await createEnterpriseBranch({ ...payload, organizationId:organizationId || undefined }, token, organizationId);
      setNotice(`Sede «${payload.name}» registrada con código ${created.code}. Puedes publicarla después de revisar sus datos.`);
      setShowCreate(false);
      await loadEnterprise();
    } finally {
      setSubmitting(false);
    }
  };

  const updateBranch = async (branch, action) => {
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      if (requiresCompany) return;
      await updateEnterpriseBranch(branch, action, token, organizationId);
      await loadEnterprise();
      setNotice(action === 'primary' ? 'Sede principal actualizada.' : branch.published ? 'Sede retirada del directorio.' : 'Sede habilitada para aparecer en la ficha pública.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (requiresCompany) return <section style={{ display: 'grid', gap: '16px' }}>
    <PlatformCompaniesPanel key={token} onOpenCompany={onOpenCompany}/>
    {contextSelector}
    <h2 style={{ margin: 0 }}>Elige una empresa</h2>
    <p style={{ margin: 0 }}>Selecciona la empresa para consultar o registrar sus sedes.</p>
    {!contextSelector&&<Button variant="primary" onClick={() => onNavigate?.('platformDashboard')}>Elegir empresa</Button>}
  </section>;

  return (
    <section style={{ maxWidth: '1240px', margin: '0 auto', display: 'grid', gap: '20px' }}>
      {platform&&<Button variant="secondary" onClick={()=>onOpenCompany?.(null)}>Ver empresas y crear empresa</Button>}
      {contextSelector}
      {canReadBusinessProfile(user) && <BusinessProfileEditor key={organizationId} organizationId={organizationId} token={token} user={user} />}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <p style={{ color: 'var(--color-text-secondary)', fontSize: '14px', margin: 0 }}>
          {canManage ? 'Registra las sedes de tu empresa, elige tu sede principal y decide cuáles aparecen en la ficha pública.' : 'Consulta los datos de las sedes autorizadas para tu cuenta. Los cambios de estructura los gestiona el administrador de empresa.'}
        </p>
        <div style={{ display: 'flex', gap: '10px' }}>
          <Button variant="secondary" onClick={() => loadEnterprise()} disabled={loading}>
            <Icon name="refresh" size={15} />
            <span>Actualizar</span>
          </Button>
          {canManage && (
            <Button variant="primary" disabled={submitting} onClick={() => setShowCreate((v) => !v)}>
              <Icon name={showCreate ? 'x-circle' : 'plus'} size={15} />
              <span>{showCreate ? 'Cancelar' : 'Nueva Sede'}</span>
            </Button>
          )}
        </div>
      </div>

      {error && <Alert variant="danger" message={error} onClose={() => setError('')} />}
      {notice && <Alert variant="success" message={notice} onClose={() => setNotice('')} />}

      {showCreate && canManage && <BranchRegistrationForm submitting={submitting} onSubmit={handleCreateBranch} onCancel={() => setShowCreate(false)} />}

      {loading ? (
        <div className="card" style={{ padding: '24px' }}><LoadingState message="Consultando empresas y sedes..." /></div>
      ) : error ? (
        <div className="card" style={{ padding: '24px' }}><Button onClick={() => loadEnterprise()}>Reintentar consulta</Button></div>
      ) : branches.length === 0 ? (
        <div className="card" style={{ padding: '24px' }}>
          <EmptyState title="Sin sedes registradas" description="Registre la primera sucursal para habilitar operación multi-sede." />
        </div>
      ) : (
        <div className="card" style={{ padding: '0', overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Sede</th>
                <th>Ciudad / Distrito</th>
                <th>Dirección</th>
                <th>Horario</th>
                <th>Aforo</th>
                <th>Estado</th>
                {canManage && <th>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {branches.filter(b=>!platform||!scope.branchId||b.id===scope.branchId).map((b) => (
                <tr key={b.id || b.code}>
                  <td style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--color-gold)' }}>{b.code}</td>
                  <td><strong>{b.name}</strong></td>
                  <td>{b.city} · {b.district}</td>
                  <td style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>{b.address}</td>
                  <td style={{ fontSize: '12px' }}>{b.scheduleSummary || '—'}</td>
                  <td>{b.capacity ?? '—'} pers.</td>
                  <td>
                    <Badge variant={b.status === 'ACTIVO' ? 'success' : 'neutral'}>{b.status || 'ACTIVO'}</Badge>
                    <span> {b.published ? 'Visible' : 'Privada'}</span>
                  </td>
                  {canManage && (
                    <td>
                      <Stack sx={{ alignItems: 'flex-start', gap: 1, py: 0.5, minWidth: 174 }}>
                        {b.status === 'ACTIVO' && <MuiButton variant="outlined" startIcon={<Icon name="shield-check" size={16} />} aria-label={`Gerente de ${b.name}`}
                          onClick={() => setManagerBranch({ branch: b, context: managerContext })}>Gerente</MuiButton>}
                        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
                          <MuiButton variant="outlined" startIcon={<Icon name="home" size={16} />} disabled={submitting} onClick={() => updateBranch(b, 'primary')}>Usar como principal</MuiButton>
                          <MuiButton variant="outlined" startIcon={<Icon name={b.published ? 'eye-off' : 'eye'} size={16} />} disabled={submitting} onClick={() => updateBranch(b, 'publication')}>{b.published ? 'Ocultar' : 'Publicar'}</MuiButton>
                        </Stack>
                      </Stack>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {canManage && managerBranch?.context === managerContext && <BranchManagerDialog branch={managerBranch.branch}
        organizationId={organizationId} token={token} onClose={() => setManagerBranch(null)} />}
    </section>
  );
}
