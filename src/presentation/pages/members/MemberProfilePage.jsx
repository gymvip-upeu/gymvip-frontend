import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import React, { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';


import { Alert } from '../../components/common/Alert.jsx';
import { Button } from '../../components/common/Button.jsx';
import MemberInfoIcon from '../../components/members/MemberInfoIcon.jsx';
import AssignedPlanModal from '../../components/members/AssignedPlanModal.jsx';
import editPlanIcon from '../../assets/icons/edit-assigned-plan.svg';
import MemberEditor from '../../components/members/MemberEditor.jsx';
import MemberSale from '../../components/members/MemberSale.jsx';
import MemberCredentials from '../../components/members/MemberCredentials.jsx';
import CredentialRecoveryDialog from '../../components/common/CredentialRecoveryDialog.jsx';
import { hasPermission } from '../../../domain/policy/permissionsService.js';
import MemberConfirmation from '../../components/members/MemberConfirmation.jsx';
import { planTypeLabel, utcDateLabel, utcTimeLabel, dateLabel, methodLabel, stateLabel, periodState } from '../../components/members/memberUtils.js';
import { formatCurrencyPen } from '../../../shared/utils/formatters.js';

export default function MemberProfilePage({ clientId, onBack, onChanged }) {
  const { memberWorkspace, checkInMember, provisionMember } = useApplicationServices().member;
  const { clientChanges } = useApplicationServices().jorge;

  const { token, user, isBusinessExecutive } = useAuth();
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const isExecutive = isBusinessExecutive();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reload, setReload] = useState(0);
  const [action, setAction] = useState(null);
  const [busy, setBusy] = useState(false);
  const [credentials, setCredentials] = useState(null);
  const [audit, setAudit] = useState(null);
  const [auditError, setAuditError] = useState('');
  const [auditPage, setAuditPage] = useState(0);

  useEffect(() => {
    let active = true;
    setData(null);
    setError('');
    memberWorkspace(clientId, token)
      .then(w => active && setData(w))
      .catch(e => active && setError(e.message));
    return () => { active = false; };
  }, [clientId, token, reload]);

  useEffect(() => {
    setAudit(null);
    setAuditError('');
  }, [clientId, reload]);

  const changed = message => {
    setAction(null);
    setNotice(message);
    setReload(n => n + 1);
    onChanged?.();
  };

  async function attendance() {
    setBusy(true);
    setError('');
    try {
      const result = await checkInMember(clientId, token);
      changed(result.message);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function provision() {
    setBusy(true);
    setError('');
    try {
      setCredentials(await provisionMember(clientId, token));
      setReload(n => n + 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function loadAudit(page = 0) {
    setAuditError('');
    try {
      setAudit(await clientChanges(clientId, page, token));
      setAuditPage(page);
    } catch (e) {
      setAuditError(e.message);
    }
  }

  return (
    <section className="member-profile">
      <button className="member-back" onClick={onBack}>← Volver a miembros</button>
      {error && <Alert variant="danger" message={error} />}
      {notice && <Alert variant="success" message={notice} onClose={() => setNotice('')} />}
      {!data ? (
        !error ? <p role="status">Cargando información del miembro…</p> : <Button variant="secondary" onClick={() => setReload(n => n + 1)}>Reintentar</Button>
      ) : (
        <>
          <section className="member-summary-panel">
            <div className="member-profile-heading">
              <div>
                <div className="member-eyebrow">INFORMACIÓN DEL MIEMBRO</div>
                <h1>{data.client.fullName}</h1>
                <div className="member-contact-line">
                  <span><MemberInfoIcon name="email" />{data.client.email || 'Sin correo'}</span>
                  <span><MemberInfoIcon name="document" />{data.client.documents.map(d => `${d.documentType}: ${d.documentNumber}`).join(' · ')}</span>
                  <span><MemberInfoIcon name="phone" />{data.client.phone || 'Sin teléfono'}</span>
                  <span><MemberInfoIcon name="calendar" />Registrado: {dateLabel(data.client.createdAt)}</span>
                </div>
              </div>
              <span className={`member-status status-${data.client.status.toLowerCase()}`}>
                {stateLabel(data.client.status)}
              </span>
            </div>

            <div className="member-stats">
              <div><strong>{data.periods.length}</strong><span>Planes contratados</span></div>
              <div><strong>{data.coverage.allowed ? 1 : 0}</strong><span>Con acceso vigente</span></div>
              <div><strong className="member-positive">{data.attendanceCount}</strong><span>Asistencias</span></div>
              <div><strong className="member-muted">—</strong><span>Inasistencias sin programación</span></div>
              <div><strong className="member-gold">{formatCurrencyPen(data.totalPaidPen)}</strong><span>Total pagado</span></div>
            </div>

            {recoveryOpen && <CredentialRecoveryDialog key={`${token}:${clientId}`} target={{id:clientId,label:data.client.fullName,kind:'member',organizationId:data.client.organizationId,branchId:data.client.branchId}} onClose={() => setRecoveryOpen(false)} />}
            <div className="member-profile-actions">
              {data.hasAppAccess && hasPermission(user, 'members.update') && <Button variant="secondary" onClick={() => setRecoveryOpen(true)}>Ayudar con el acceso</Button>}
              <Button
                variant="primary"
                disabled={data.client.status !== 'ACTIVO'}
                onClick={() => setAction({ kind: 'sale' })}
              >
                {data.coverage.state === 'SIN_MEMBRESIA' || data.coverage.state === 'CANCELADA' ? 'Asignar plan' : 'Renovar plan'}
              </Button>
              <Button variant="secondary" onClick={() => setAction({ kind: 'edit' })}>Editar miembro</Button>
              <Button variant="secondary" disabled={busy || !data.coverage.allowed} onClick={attendance}>
                {busy ? 'Procesando…' : 'Registrar asistencia'}
              </Button>
              {!data.hasAppAccess && (
                <Button variant="secondary" disabled={busy || data.client.status !== 'ACTIVO'} onClick={provision}>
                  Crear acceso de cliente
                </Button>
              )}
            </div>

            <p className="member-coverage-line">
              <span className={`member-status state-${data.coverage.state.toLowerCase()}`}>{stateLabel(data.coverage.state)}</span>
              {' '}{data.coverage.planName || 'Sin plan asignado'}
              {data.coverage.lastIncludedDate && ` · Último día válido: ${dateLabel(data.coverage.lastIncludedDate)}`}
            </p>
            {data.notes && <div className="member-notes"><strong>Notas del miembro</strong><p>{data.notes}</p></div>}
          </section>

          <section className="member-panel">
            <header>
              <h2>Historial de planes</h2>
              <span>{data.periods.length} periodos</span>
            </header>
            <div className="member-table-wrap">
              <table className="member-table">
                <thead>
                  <tr>
                    <th>Plan</th>
                    <th>Tipo</th>
                    <th>Estado</th>
                    <th>Inicio</th>
                    <th>Último día</th>
                    <th>Precio</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {data.periods.map(p => {
                    const state = periodState(p, data.coverage);
                    return (
                      <tr key={p.id}>
                        <td><strong>{p.plan_name}</strong>{p.cancellation_reason && <small>Motivo: {p.cancellation_reason}</small>}</td>
                        <td>{planTypeLabel(p.duration_days)}<small>{p.duration_days} días</small></td>
                        <td><span className={`member-status state-${state.toLowerCase()}`}>{stateLabel(state)}</span></td>
                        <td>{dateLabel(p.start_date)}</td>
                        <td>{dateLabel(new Date(new Date(String(p.end_date).slice(0, 10) + 'T12:00:00Z').getTime() - 86400000).toISOString())}</td>
                        <td>{formatCurrencyPen(p.price_pen)}</td>
                        <td>
                          {['VIGENTE', 'POR_VENCER'].includes(state) && isExecutive ? (
                            <button
                              className="member-plan-edit"
                              title="Editar plan asignado"
                              aria-label={`Editar plan asignado: ${p.plan_name}`}
                              onClick={() => setAction({ kind: 'plan', period: p })}
                            >
                              <img src={editPlanIcon} alt="" />
                            </button>
                          ) : !p.cancelled_at_utc && isExecutive ? (
                            <button className="member-text-action member-danger" onClick={() => setAction({ kind: 'cancel', period: p })}>
                              Cancelar plan
                            </button>
                          ) : (
                            <span className="member-muted">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {!data.periods.length && (
                    <tr>
                      <td colSpan={7} className="member-empty">Aún no hay planes asignados.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="member-panel-footnote">Para ampliar la vigencia, utiliza Renovar plan y registra el pago. Las condiciones originales se conservan.</p>
          </section>

          <section className="member-panel">
            <header>
              <h2>Historial de pagos</h2>
              <span>{data.payments.length} pagos</span>
            </header>
            <div className="member-table-wrap">
              <table className="member-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Plan</th>
                    <th>Monto</th>
                    <th>Método</th>
                    <th>N.º operación</th>
                    <th>Notas</th>
                  </tr>
                </thead>
                <tbody>
                  {data.payments.map(p => (
                    <tr key={p.id}>
                      <td>{utcDateLabel(p.payment_timestamp_utc)}</td>
                      <td>{p.plan_name}</td>
                      <td>{formatCurrencyPen(p.amount_pen)}</td>
                      <td>{methodLabel(p.payment_method)}</td>
                      <td>{p.external_reference || '—'}</td>
                      <td>{p.notes || '—'}</td>
                    </tr>
                  ))}
                  {!data.payments.length && (
                    <tr>
                      <td colSpan={6} className="member-empty">No hay pagos registrados.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="member-panel">
            <header>
              <h2>Historial de asistencias</h2>
              <span>Últimos 100 registros</span>
            </header>
            <div className="member-table-wrap">
              <table className="member-table">
                <thead>
                  <tr>
                    <th>Día</th>
                    <th>Hora de ingreso (Lima)</th>
                    <th>Registrado por</th>
                  </tr>
                </thead>
                <tbody>
                  {data.attendance.map(a => (
                    <tr key={a.id}>
                      <td>{dateLabel(a.attendance_date)}</td>
                      <td>{utcTimeLabel(a.checked_at_utc)}</td>
                      <td>{a.recorded_by}</td>
                    </tr>
                  ))}
                  {!data.attendance.length && (
                    <tr>
                      <td colSpan={3} className="member-empty">Todavía no hay asistencias registradas.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {isExecutive && (
            <section className="member-panel member-audit">
              <header>
                <h2>Historial de cambios de datos</h2>
                <button className="member-text-action" onClick={() => loadAudit()}>Consultar historial</button>
              </header>
              {auditError && <Alert variant="danger" message={auditError} />}
              {audit && (
                <>
                  <div className="member-table-wrap">
                    <table className="member-table">
                      <thead>
                        <tr>
                          <th>Fecha</th>
                          <th>Autor</th>
                          <th>Campo</th>
                          <th>Antes</th>
                          <th>Después</th>
                        </tr>
                      </thead>
                      <tbody>
                        {audit.content.map((a, i) => (
                          <tr key={`${a.changeId}-${i}`}>
                            <td>{utcDateLabel(a.changedAtUtc)}</td>
                            <td>{a.actor}</td>
                            <td>{a.field}</td>
                            <td>{a.before || '—'}</td>
                            <td>{a.after || '—'}</td>
                          </tr>
                        ))}
                        {!audit.content.length && (
                          <tr>
                            <td colSpan={5} className="member-empty">No hay cambios de datos registrados.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="member-pagination">
                    <Button variant="secondary" disabled={auditPage === 0} onClick={() => loadAudit(auditPage - 1)}>Anterior</Button>
                    <span>Página {auditPage + 1}</span>
                    <Button variant="secondary" disabled={audit.last} onClick={() => loadAudit(auditPage + 1)}>Siguiente</Button>
                  </div>
                </>
              )}
            </section>
          )}

          {action?.kind === 'edit' && (
            <MemberEditor client={data.client} token={token} onClose={() => setAction(null)} onSaved={() => changed('Datos actualizados correctamente.')} />
          )}
          {action?.kind === 'plan' && (
            <AssignedPlanModal
              client={data.client}
              period={action.period}
              coverage={data.coverage}
              onClose={() => setAction(null)}
              onExtend={() => setAction({ kind: 'sale' })}
              onCancel={() => setAction({ kind: 'cancel', period: action.period })}
            />
          )}
          {action?.kind === 'sale' && (
            <MemberSale client={data.client} onClose={() => setAction(null)} onSaved={() => changed('Pago registrado y membresía actualizada.')} />
          )}
          {action?.kind === 'cancel' && (
            <MemberConfirmation
              client={data.client}
              period={action.period}
              token={token}
              onClose={() => setAction({ kind: 'plan', period: action.period })}
              onSaved={() => changed('Plan cancelado. El historial y su pago se conservaron.')}
            />
          )}
        </>
      )}
      {credentials && <MemberCredentials credentials={credentials} onClose={() => setCredentials(null)} />}
    </section>
  );
}
