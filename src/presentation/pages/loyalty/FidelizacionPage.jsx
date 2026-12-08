import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, LinearProgress, MenuItem, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import EnterpriseBranchWorkspace from '../../components/common/EnterpriseBranchWorkspace.jsx';
import { Icon } from '../../components/common/Icons.jsx';
import { loyaltyCommand, loyaltyStorageKey, restoreLoyaltyCommand } from '../../../domain/model/loyalty.js';
import LoyaltyBenefitsWorkspace from './LoyaltyBenefitsWorkspace.jsx';

const empty = () => ({ action: 'ENROLL', pointsDelta: '', reason: '', reference: '', confirmed: false });
const time = value => new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));

function StaffLoyaltyPanel({ scope }) {
  const { user, token } = useAuth();
  const { loyalty: service, uiPreferences, config } = useApplicationServices();
  const context = useMemo(() => ({ organizationId: scope.organizationId, branchId: scope.branchId }), [scope.organizationId, scope.branchId]);
  const [restored] = useState(() => { try { const key = loyaltyStorageKey(user?.id || user?.accountId, context, config.apiBaseUrl), raw = uiPreferences.readTabSetting(key); return { key, command: raw ? restoreLoyaltyCommand(JSON.parse(raw), context) : null, error: '' }; } catch { return { key: null, command: null, error: 'No se pudo recuperar el intento guardado. Consulta saldo e historial antes de otro ajuste.' }; } });
  const [selected, setSelected] = useState(restored.command?.clientId || ''), [query, setQuery] = useState('');
  const [candidates, setCandidates] = useState({ loading: false, items: [], error: '', query: '' });
  const [data, setData] = useState({ loading: false, value: null, error: '' }), [refresh, setRefresh] = useState(0), [fields, setFields] = useState(empty);
  const [proposal, setProposal] = useState(null), [pending, setPending] = useState(restored.command), [saving, setSaving] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const mounted = useRef(true), guard = useRef(false), searchController = useRef(null);
  const summary = data.value, locked = saving || Boolean(pending) || Boolean(restored.error);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; searchController.current?.abort(); }; }, []);
  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController(); setData({ loading: true, value: null, error: '' });
    Promise.resolve().then(() => service.summary(context, selected, token, controller.signal)).then(value => { if (!controller.signal.aborted) { setData({ loading: false, value, error: '' }); setFields({ ...empty(), action: value.enrolled ? 'POINTS' : 'ENROLL' }); } })
      .catch(failure => { if (!controller.signal.aborted) setData({ loading: false, value: null, error: failure.message }); });
    return () => controller.abort();
  }, [service, context, selected, token, refresh]);
  function search(event) {
    event.preventDefault(); searchController.current?.abort(); const controller = new AbortController(); searchController.current = controller;
    setCandidates({ loading: true, items: [], error: '', query: query.trim() });
    Promise.resolve().then(() => service.candidates(context, query, token, controller.signal)).then(items => { if (!controller.signal.aborted && mounted.current) setCandidates({ loading: false, items, error: '', query: query.trim() }); })
      .catch(failure => { if (!controller.signal.aborted && mounted.current) setCandidates({ loading: false, items: [], error: failure.message, query: query.trim() }); });
  }
  function prepare(event) {
    event.preventDefault(); if (locked || !summary?.canManage) return; setError('');
    try { setProposal(loyaltyCommand(context, summary, { ...fields, enrolled: fields.action === 'ENROLL' ? !summary.enrolled : null }, globalThis.crypto.randomUUID())); }
    catch (failure) { setError(failure.message); }
  }
  async function confirm(command) {
    if (!command || guard.current || !restored.key) return;
    try { uiPreferences.writeTabSetting(restored.key, JSON.stringify(command)); } catch { setError('No se pudo conservar el intento. No se envió el ajuste.'); return; }
    guard.current = true; setSaving(true); setPending(command); setError('');
    try {
      await service.command(context, command, token); if (!mounted.current) return;
      uiPreferences.removeTabSetting(restored.key); setPending(null); setProposal(null); setSelected(command.clientId); setRefresh(value => value + 1);
      setNotice('Cambio registrado con su historial. No se modificaron pagos ni descuentos.');
    } catch (failure) {
      if (!mounted.current) return;
      if ([400, 409].includes(failure.status) && !failure.uncertain) { try { uiPreferences.removeTabSetting(restored.key); setPending(null); setProposal(null); setRefresh(value => value + 1); } catch { setError('Conserva el intento antes de registrar otro cambio.'); return; } }
      setError(failure.message || 'Consulta el historial y recupera el mismo intento.');
    } finally { guard.current = false; if (mounted.current) setSaving(false); }
  }
  return <Stack sx={{ gap: 2.5, minWidth: 0 }}>
    <Typography variant="h5">Fidelización voluntaria</Typography>
    <Typography>Consulta puntos y registra ajustes revisados. Los puntos no son dinero ni generan un descuento automático. Inscripción y comunicaciones comerciales son decisiones separadas.</Typography>
    <Box component="form" onSubmit={search} sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}><TextField label="Nombre o código de miembro" value={query} onChange={event => setQuery(event.target.value)} disabled={locked} slotProps={{ htmlInput: { minLength: 2, maxLength: 80 } }} /><Button type="submit" disabled={locked || candidates.loading} startIcon={<Icon name="search" />}>Buscar miembro</Button></Box>
    {candidates.loading && <LinearProgress aria-label="Buscando miembros" />}{candidates.error && <Alert severity="error">{candidates.error}</Alert>}
    {candidates.query && !candidates.loading && !candidates.error && <Typography variant="body2">Hasta20 coincidencias de «{candidates.query}» en la sede actual.</Typography>}
    {candidates.items.length > 0 && <Stack direction="row" sx={{ gap: 1.5, flexWrap: 'wrap' }}>{candidates.items.map(row => <Button key={row.id} disabled={locked} variant={selected === row.id ? 'contained' : 'outlined'} onClick={() => { setSelected(row.id); setNotice(''); setError(''); }}>{row.name} · {row.code || 'Sin código'}</Button>)}</Stack>}
    {data.loading && <LinearProgress aria-label="Consultando fidelización" />}{data.error && <Alert severity="error" action={<Button onClick={() => setRefresh(value => value + 1)}>Reintentar saldo</Button>}>{data.error}</Alert>}
    {error && <Alert severity="error">{error}</Alert>}{restored.error && <Alert severity="error">{restored.error}</Alert>}{notice && <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert>}
    {pending && <Alert severity="warning" action={<Button disabled={saving} onClick={() => confirm(pending)} startIcon={<Icon name="refresh" />}>Recuperar intento</Button>}>Cambio pendiente: {pending.payload.action === 'POINTS' ? pending.payload.pointsDelta + ' puntos' : pending.payload.enrolled ? 'Inscripción voluntaria' : 'Retiro del programa'}. {pending.payload.reason}. No registres otro ajuste hasta confirmar su resultado.</Alert>}
    {summary && <>
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, justifyContent: 'space-between' }}><Box><Typography variant="h6">{summary.memberName} · {summary.memberCode || 'Sin código'}</Typography><Typography>{summary.enrolled ? 'Inscripción activa' : 'No inscrito'} · Nivel {summary.tierLevel}</Typography><Typography>Saldo: {summary.pointsBalance} puntos · Acumulados históricos: {summary.lifetimePoints}</Typography><Typography variant="body2">Consulta: {time(summary.generatedAt)} (Lima). Retirar el programa conserva puntos e historial.</Typography></Box><Button onClick={() => setRefresh(value => value + 1)} disabled={saving || data.loading} startIcon={<Icon name="refresh" />}>Actualizar saldo</Button></Stack>
      {summary.progress?.registeredTierMatches === false && <Alert severity="warning">El nivel registrado difiere del derivado por acumulado ({summary.progress.derivedTier}). Revisa el historial con el responsable del programa; no se corrigió automáticamente.</Alert>}
      {!summary.canManage ? <Alert severity="info">Consulta autorizada. Tu cuenta no permite inscribir o ajustar puntos en esta sede.</Alert> : <Stack component="form" onSubmit={prepare} sx={{ gap: 2, maxWidth: 640 }}>
        <TextField select label="Operación" value={fields.action} disabled={locked} onChange={event => setFields({ ...empty(), action: event.target.value })}><MenuItem value="ENROLL">{summary.enrolled ? 'Retirar del programa' : 'Inscribir voluntariamente'}</MenuItem>{summary.enrolled && <MenuItem value="POINTS">Ajustar puntos</MenuItem>}</TextField>
        {fields.action === 'POINTS' && <TextField required label="Variación de puntos" value={fields.pointsDelta} disabled={locked} onChange={event => { if (/^-?\d{0,5}$/.test(event.target.value)) setFields({ ...fields, pointsDelta: event.target.value }); }} helperText="Entero distinto de cero, hasta10000. Anteponer - para descontar dentro del saldo." slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 6 } }} />}
        <TextField required label="Motivo del cambio" value={fields.reason} disabled={locked} onChange={event => setFields({ ...fields, reason: event.target.value })} slotProps={{ htmlInput: { minLength: 8, maxLength: 200 } }} helperText="8–200 caracteres, sin datos sensibles." />
        {fields.action === 'ENROLL' && !summary.enrolled && <TextField required label="Referencia del consentimiento voluntario" value={fields.reference} disabled={locked} onChange={event => setFields({ ...fields, reference: event.target.value })} slotProps={{ htmlInput: { minLength: 8, maxLength: 100 } }} helperText="8–100 caracteres. Referencia interna a la evidencia revisada; no contraseña ni documento personal." />}
        <FormControlLabel control={<Checkbox checked={fields.confirmed} disabled={locked} onChange={event => setFields({ ...fields, confirmed: event.target.checked })} />} label={fields.action === 'ENROLL' && !summary.enrolled ? 'El miembro prestó consentimiento voluntario y revisé su evidencia' : 'Revisé el cambio y tengo autorización para registrarlo'} />
        <Button type="submit" variant="contained" disabled={locked || !fields.confirmed} startIcon={<Icon name="check-circle" />}>Revisar cambio</Button>
      </Stack>}
      <Typography variant="h6">Historial de puntos</Typography>
      {!summary.history.length ? <Typography>No hay movimientos de puntos registrados.</Typography> : <TableContainer tabIndex={0}><Table size="small" aria-label="Historial de puntos"><TableHead><TableRow>{['Referencia', 'Fecha (Lima)', 'Puntos', 'Motivo'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead><TableBody>{summary.history.map((row, index) => <TableRow key={row.code + ':' + index}><TableCell>{row.code}</TableCell><TableCell>{time(row.recordedAt)}</TableCell><TableCell>{row.delta}</TableCell><TableCell sx={{ overflowWrap: 'anywhere', maxWidth: 360 }}>{row.reason}</TableCell></TableRow>)}</TableBody></Table></TableContainer>}
      {summary.hasMore && <Typography variant="body2">Se muestran los30 movimientos más recientes. El saldo incluye todo el historial registrado.</Typography>}
    </>}
    <Dialog open={Boolean(proposal)} onClose={() => !saving && setProposal(null)} fullWidth maxWidth="sm" aria-labelledby="loyalty-confirm-title"><DialogTitle id="loyalty-confirm-title">Confirmar cambio de fidelización</DialogTitle><DialogContent><Stack sx={{ gap: 2 }}><Typography>{summary?.memberName}</Typography><Typography>{proposal?.payload.action === 'POINTS' ? 'Variación: ' + proposal.payload.pointsDelta + ' puntos' : proposal?.payload.enrolled ? 'Inscripción voluntaria' : 'Retiro del programa'}</Typography><Typography>{proposal?.payload.reason}</Typography><Typography>No cambia cobros o permisos de comunicación. El historial se conserva y un resultado perdido se recupera con el mismo intento.</Typography>{error && <Alert severity="error">{error}</Alert>}</Stack></DialogContent><DialogActions sx={{ p: 2, gap: 1.5, flexWrap: 'wrap' }}><Button disabled={saving} onClick={() => setProposal(null)}>Volver</Button><Button variant="contained" disabled={saving} onClick={() => confirm(pending || proposal)} startIcon={<Icon name="check-circle" />}>{saving ? 'Registrando…' : pending ? 'Recuperar intento' : 'Confirmar cambio'}</Button></DialogActions></Dialog>
    <LoyaltyBenefitsWorkspace scope={scope} onChanged={() => setNotice('Se registró un reintegro de beneficio. Usa Actualizar saldo para consultar el estado del miembro elegido; conservamos cualquier formulario que estés preparando.')} />
  </Stack>;
}

export default function FidelizacionPage({ scope, onNavigate }) {
  const { token } = useAuth();
  return <EnterpriseBranchWorkspace key={token + ':' + (scope?.organizationId || 'unselected')} scope={scope} onNavigate={onNavigate}>{operationScope => <StaffLoyaltyPanel key={token + ':' + operationScope.organizationId + ':' + operationScope.branchId} scope={operationScope} />}</EnterpriseBranchWorkspace>;
}
