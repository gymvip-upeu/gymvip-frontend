import React, { useState, useEffect, useCallback } from 'react';
import { Paper, Stack, List, ListItemButton, ListItemIcon, ListItemText, Typography, Accordion, AccordionSummary, AccordionDetails } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { Icon } from '../../components/common/Icons';
import { LoadingState } from '../../components/feedback/LoadingState';
import { getReminderConfigApi, getReminderCutsApi, evaluateRemindersNowApi } from '../../api/reminderApi';
import { getConfigurationEntries, canReadConfigurationRules } from '../../services/configurationNavigation';

export default function SettingsPage({ onNavigate }) {
  const { token, user, isAdmin, isGerente } = useAuth();
  const entries=getConfigurationEntries(user);
  const canReadRules=canReadConfigurationRules(user);
  const isExecutive=isAdmin() || isGerente();
  const [loadingConfig,setLoadingConfig]=useState(true);
  const [evaluating,setEvaluating]=useState(false);
  const [configError,setConfigError]=useState('');
  const [configSuccess,setConfigSuccess]=useState('');
  const [reminderConfig,setReminderConfig]=useState(null);
  const [cuts,setCuts]=useState([]);
  const [cutsError,setCutsError]=useState('');
  const loadReminderConfig=useCallback(async()=>{
    if(!token || !canReadRules) return;
    setLoadingConfig(true);setConfigError('');
    try {
      setReminderConfig(await getReminderConfigApi(token));
      try {setCuts(await getReminderCutsApi(token));setCutsError('');} catch(error){setCutsError(error.message);}
    } catch(error){setConfigError(error.message || 'No se pudo cargar la configuración.');}
    finally {setLoadingConfig(false);}
  },[token,canReadRules]);
  useEffect(()=>{loadReminderConfig();},[loadReminderConfig]);
  const handleEvaluateNow=async()=>{
    if(!isExecutive) return;
    setEvaluating(true);setConfigError('');setConfigSuccess('');
    try {const result=await evaluateRemindersNowApi(token);setConfigSuccess(result.message || 'Evaluación completada.');await loadReminderConfig();}
    catch(error){setConfigError(error.message || 'No se pudo ejecutar la evaluación.');}
    finally {setEvaluating(false);}
  };
  return <Stack className="settings-page" spacing={3} sx={{maxWidth:1040,mx:'auto',pb:4}}>
    {entries.length>0 && <Paper component="section" variant="outlined" aria-label="Módulos de configuración" sx={{overflow:'hidden'}}>
      <List disablePadding>
        {entries.map(entry=><ListItemButton key={entry.id} component="button" onClick={()=>onNavigate?.(entry.id)}
          sx={{width:'100%',textAlign:'left',px:{xs:2,sm:3},py:2,gap:1,minHeight:72,borderBottom:'1px solid',borderColor:'divider','&:last-child':{borderBottom:0}}}>
          <ListItemIcon sx={{minWidth:32,color:'primary.main'}}><Icon name={entry.iconName} size={21} /></ListItemIcon>
          <ListItemText primary={entry.label} secondary={entry.description} slotProps={{primary:{fontWeight:600},secondary:{sx:{mt:0.5}}}} />
          <Icon name="chevron-right" size={18} />
        </ListItemButton>)}
      </List>
    </Paper>}
    {canReadRules && <Accordion defaultExpanded={entries.length===0} disableGutters variant="outlined">
      <AccordionSummary expandIcon={<Icon name="chevron-down" size={18} />}><Typography component="h2" variant="subtitle1">Reglas y recordatorios</Typography></AccordionSummary>
      <AccordionDetails sx={{p:{xs:2,sm:3}}}>
        <div style={{ display: 'grid', gap: '24px' }}>
          {configError && <Alert variant="danger" message={configError} onClose={() => setConfigError('')} />}
          {configSuccess && <Alert variant="success" message={configSuccess} onClose={() => setConfigSuccess('')} />}

          {loadingConfig ? (
            <LoadingState message="Cargando la configuración de recordatorios…" />
          ) : (
            <>
              {/* Tarjeta: Formulario de Parámetros Persistidos */}
              <div className="card" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ color: 'var(--color-gold)' }} aria-hidden="true">
                      <Icon name="bell" size={20} />
                    </span>
                    <h2 style={{ fontSize: '17px', fontWeight: 700, margin: 0, color: 'var(--color-text-primary)' }}>
                      Evaluación de vencimientos
                    </h2>
                  </div>
                  <Badge variant={isExecutive ? 'gold' : 'neutral'}>
                    {isExecutive ? 'Control Ejecutivo' : 'Modo Solo Lectura (Recepción)'}
                  </Badge>
                </div>

                {reminderConfig && (
                  <p>Estado guardado: <strong>{reminderConfig.enabled ? 'Habilitado' : 'Pausado'}</strong></p>
                )}
                {isExecutive && (
                  <div className="reminder-actions">
                    <Button onClick={() => onNavigate('reminders')}>Abrir Recordatorios</Button>
                    <Button variant="secondary" onClick={handleEvaluateNow} disabled={evaluating}>
                      <Icon name="refresh" size={15} />
                      {evaluating ? 'Procesando corte…' : 'Ejecutar corte manual'}
                    </Button>
                  </div>
                )}
                <details className="settings-reminder-history">
                  <summary>Historial de cortes</summary>
                  {cutsError ? (
                    <Alert variant="danger" message={cutsError} />
                  ) : cuts.length === 0 ? (
                    <p>No se han registrado cortes de evaluación.</p>
                  ) : (
                    <div className="member-table-wrap">
                      <table className="member-table">
                        <thead>
                          <tr><th>Fecha</th><th>Candidatos</th><th>Avisos solicitados</th><th>Omitidos</th><th>Ejecutado por</th></tr>
                        </thead>
                        <tbody>
                          {cuts.map((cut) => (
                            <tr key={cut.id}>
                              <td>{cut.cut_date}</td>
                              <td>{cut.candidates_evaluated}</td>
                              <td>{cut.notices_requested}</td>
                              <td>{cut.notices_skipped}</td>
                              <td>{cut.triggered_by}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </details>
              </div>

              {/* Tarjeta: Reglas Canónicas Inmutables de Negocio */}
              <div className="card" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
                  <span style={{ color: 'var(--color-gold)' }} aria-hidden="true">
                    <Icon name="shield-check" size={20} />
                  </span>
                  <h2 style={{ fontSize: '17px', fontWeight: 700, margin: 0, color: 'var(--color-text-primary)' }}>
                    Reglas de Negocio Aprobadas (Inmutables)
                  </h2>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '14px', fontSize: '13px' }}>
                  <div style={{ padding: '14px', background: 'var(--color-surface-input)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                    <span style={{ color: 'var(--color-text-muted)', fontSize: '11px', textTransform: 'uppercase', display: 'block' }}>Duración Estándar</span>
                    <strong style={{ color: 'var(--color-gold)', fontSize: '14px' }}>30 Días Calendario Exactos</strong>
                    <p style={{ margin: '6px 0 0', color: 'var(--color-text-secondary)', fontSize: '12px', lineHeight: 1.4 }}>
                      Las coberturas mensuales inician el día de contratación y culminan a los 30 días exactos (inicio incluido, fin excluido).
                    </p>
                  </div>

                  <div style={{ padding: '14px', background: 'var(--color-surface-input)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                    <span style={{ color: 'var(--color-text-muted)', fontSize: '11px', textTransform: 'uppercase', display: 'block' }}>Período de Gracia</span>
                    <strong style={{ color: 'var(--color-danger)', fontSize: '14px' }}>0 Días (Tolerancia Cero)</strong>
                    <p style={{ margin: '6px 0 0', color: 'var(--color-text-secondary)', fontSize: '12px', lineHeight: 1.4 }}>
                      Al vencer la vigencia, el acceso por torniquete y la validez de credenciales quedan denegados de forma inmediata.
                    </p>
                  </div>

                  <div style={{ padding: '14px', background: 'var(--color-surface-input)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                    <span style={{ color: 'var(--color-text-muted)', fontSize: '11px', textTransform: 'uppercase', display: 'block' }}>Modalidad de Cobro</span>
                    <strong style={{ color: 'var(--color-success)', fontSize: '14px' }}>Canales habilitados al cobrar</strong>
                    <p style={{ margin: '6px 0 0', color: 'var(--color-text-secondary)', fontSize: '12px', lineHeight: 1.4 }}>
                      Consulta los métodos disponibles en Cobros. Todo pago digital requiere confirmación del servidor.
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </AccordionDetails>
    </Accordion>}
  </Stack>;
}
