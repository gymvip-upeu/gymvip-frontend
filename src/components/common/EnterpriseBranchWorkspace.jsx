import React, { useEffect, useState } from 'react';
import { Alert, Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext';
import { httpClient } from '../../api/httpClient';
import { isSuperAdminAccount } from '../../security/permissionsService';
import { filterOperationalBranches, initialOperationalBranch, isCorporateOperator } from '../../security/enterpriseScope';

export default function EnterpriseBranchWorkspace({ scope, onNavigate, children, allowAll = false, onScopeChange }) {
  const { user, token } = useAuth();
  const platform = isSuperAdminAccount(user);
  const organizationId = scope?.organizationId || (platform ? '' : user?.organizationId) || '';
  const preferredBranch = scope?.branchId || (platform ? '' : user?.branchId || user?.primaryBranchId) || '';
  const corporate = isCorporateOperator(user);
  const context = organizationId + ':' + preferredBranch;
  const [rows, setRows] = useState([]);
  const [selection, setSelection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const branches = filterOperationalBranches(rows, organizationId, corporate, preferredBranch);
  const selectedId = selection?.context === context && branches.some(branch => String(branch.id) === selection.id)
    ? selection.id : initialOperationalBranch(branches, preferredBranch);
  const selected = branches.find(branch => String(branch.id) === selectedId);

  useEffect(() => {
    if (platform && !organizationId) { setLoading(false); setRows([]); return undefined; }
    const controller = new AbortController();
    setLoading(true); setError(''); setRows([]);
    const query = organizationId ? '?' + new URLSearchParams({ organizationId }) : '';
    httpClient('/api/v1/enterprise/branches' + query, { signal: controller.signal }, token)
      .then(async response => {
        const body = await response.json().catch(() => null);
        if (!response.ok || !Array.isArray(body)) throw new Error(body?.message || 'No se pudieron consultar las sedes autorizadas.');
        if (!controller.signal.aborted) setRows(body);
      })
      .catch(reason => { if (!controller.signal.aborted) setError(reason.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [platform, organizationId, token, revision]);

  useEffect(() => {
    if (!loading && !error && selectedId && onScopeChange) {
      const choice = rows.find(branch => String(branch.id) === selectedId);
      if (choice && (!organizationId || String(choice.organizationId) === String(organizationId))) onScopeChange(choice);
    }
  }, [organizationId, selectedId, loading, error, onScopeChange, rows]);

  if (platform && !organizationId) return <Paper sx={{ p: 3 }}><Stack spacing={2}>
    <Alert severity="info">Selecciona una empresa desde la consola para abrir su operación.</Alert>
    <Button onClick={() => onNavigate?.('platformDashboard')}>Elegir empresa</Button>
  </Stack></Paper>;
  return <Stack spacing={3}>
    <Paper sx={{ p: 2 }}><Stack spacing={2}>
      <Typography variant="subtitle1">{scope?.organizationName || user?.organizationName || 'Operación de tu empresa'}</Typography>
      {loading ? <Typography role="status">Consultando sedes autorizadas…</Typography> : error ? <>
        <Alert severity="error">{error}</Alert><Button onClick={() => setRevision(value => value + 1)}>Reintentar sedes</Button>
      </> : !branches.length ? <Alert severity="info">No hay una sede activa autorizada para esta operación. Solicita revisar la asignación de tu cuenta.</Alert> : <TextField
        select fullWidth label="Sede de operación" value={selectedId}
        onChange={event => setSelection({ context, id: event.target.value })}
        disabled={!corporate || branches.length === 1}
      >
        <MenuItem value="">{allowAll && corporate ? 'Todas las sedes autorizadas' : 'Selecciona una sede'}</MenuItem>
        {branches.map(branch => <MenuItem key={branch.id} value={String(branch.id)}>{branch.name}</MenuItem>)}
      </TextField>}
      {!loading && !error && branches.length > 1 && !selected && !(allowAll && corporate) && <Typography variant="body2">Elige una sede para consultar o registrar sus operaciones.</Typography>}
    </Stack></Paper>
    {!loading && !error && (selected || allowAll && corporate && branches.length > 0) && <React.Fragment key={organizationId + ':' + (selected?.id || 'all')}>
      {children?.({ ...scope, organizationId: organizationId || selected?.organizationId, branchId: selected ? String(selected.id) : '', branchName: selected?.name || '' })}
    </React.Fragment>}
  </Stack>;
}
