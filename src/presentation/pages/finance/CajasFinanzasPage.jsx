import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import FinancialBreakdownPanel from './FinancialBreakdownPanel.jsx';
// ==============================================================================
// GYM VIP — Pantalla: CajasFinanzasPage (Cajas y Movimientos Financieros EMP-09)
// ==============================================================================

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';

import { formatCurrencyPen } from '../../../shared/utils/formatters.js';
import { hasPermission } from '../../../domain/policy/permissionsService.js';
import { Alert } from '../../components/common/Alert.jsx';
import { Badge } from '../../components/common/Badge.jsx';
import { Button } from '../../components/common/Button.jsx';
import { VipTabBar } from '../../components/common/VipTabBar.jsx';

const FINANCE_TABS = [
  { id: 'cashbox', label: 'Caja operativa de turno', icon: 'credit-card' },
  { id: 'accounting', label: 'Contabilidad y conciliación', icon: 'bar-chart' },
];

export default function CajasFinanzasPage({ onNavigate, scope }) {
  const { listCashRegistersApi, openCashRegisterApi, recordCashMovementApi, closeCashRegisterApi } = useApplicationServices().enterpriseOps;

  const { token, user } = useAuth();
  const branchId = scope?.branchId;
  const canReadReports = hasPermission(user, 'reports.read');
  const canOperateCash = hasPermission(user, 'payments.create');
  const [activeTab, setActiveTab] = useState('cashbox');
  const [registers, setRegisters] = useState([]);
  const [openingAmountPen, setOpeningAmountPen] = useState('200.00');
  const [notes, setNotes] = useState('');
  const [movForm, setMovForm] = useState({ movementType: 'INGRESO', paymentMethod: 'EFECTIVO', amountPen: '20.00', concept: '' });
  const [declaredClose, setDeclaredClose] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const summary = useMemo(() => {
    return registers.reduce((acc, reg) => {
      const opening = Number(reg.opening_amount_pen || 0);
      const expected = Number(reg.expected_closing_pen || 0);
      const declared = reg.declared_closing_pen != null ? Number(reg.declared_closing_pen) : null;
      acc.totalExpected += expected;
      acc.totalOpening += opening;
      if (declared != null) {
        acc.totalDeclared += declared;
        acc.variance += (declared - expected);
      }
      if (reg.status === 'ABIERTA') acc.openCount += 1;
      else acc.closedCount += 1;
      return acc;
    }, { totalOpening: 0, totalExpected: 0, totalDeclared: 0, variance: 0, openCount: 0, closedCount: 0 });
  }, [registers]);

  const loadData = useCallback(async () => {
    setError('');
    try {
      const list = await listCashRegistersApi(token, branchId);
      setRegisters(Array.isArray(list) ? list : []);
    } catch (e) {
      setError(e.message);
    }
  }, [token, branchId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openReg = registers.find((r) => r.status === 'ABIERTA');

  const handleOpen = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await openCashRegisterApi({ branchId, openingAmountPen: Math.max(0, Number(openingAmountPen) || 0), notes }, token);
      setNotice('Caja abierta correctamente.');
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleMovement = async (e) => {
    e.preventDefault();
    if (!openReg) return;
    setError('');
    try {
      await recordCashMovementApi(openReg.id, {
        ...movForm,
        amountPen: Math.max(0.01, Number(movForm.amountPen) || 0.01),
      }, token);
      setNotice('Movimiento registrado en caja activa.');
      setMovForm({ ...movForm, concept: '' });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleClose = async () => {
    if (!openReg) return;
    setError('');
    try {
      const val = declaredClose !== '' ? Math.max(0, Number(declaredClose)) : Number(openReg.expected_closing_pen);
      await closeCashRegisterApi(openReg.id, val, token);
      setNotice('Caja cerrada y arqueo guardado.');
      setDeclaredClose('');
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section style={{ maxWidth: '1240px', margin: '0 auto', display: 'grid', gap: '18px' }}>
      {canReadReports && hasPermission(user, 'payments.read') && <FinancialBreakdownPanel key={`${scope?.organizationId || 'own'}:${scope?.branchId || 'all'}`} scope={scope} />}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <p style={{ margin: 0, fontSize: '14px', color: 'var(--color-text-secondary)' }}>
          Separación entre <strong>Caja operativa</strong> (turnos, ingresos/egresos PEN) y <strong>Contabilidad</strong> (arqueos y conciliación).
        </p>
        {canReadReports && onNavigate && (
          <Button variant="secondary" onClick={() => onNavigate('reports')}>
            Ir a Reportes e Indicadores →
          </Button>
        )}
      </div>

      <VipTabBar
        tabs={FINANCE_TABS}
        activeTab={activeTab}
        onChange={setActiveTab}
        ariaLabel="Submódulos financieros: Caja vs Contabilidad"
      />

      {error && <Alert variant="danger" message={error} onClose={() => setError('')} />}
      {notice && <Alert variant="success" message={notice} onClose={() => setNotice('')} />}

      {activeTab === 'accounting' ? (
        <div style={{ display: 'grid', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
            <div className="card" style={{ padding: '16px' }}>
              <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>Cajas abiertas / cerradas</span>
              <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '4px' }}>{summary.openCount} / {summary.closedCount}</div>
            </div>
            <div className="card" style={{ padding: '16px' }}>
              <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>Total esperado acumulado</span>
              <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--color-gold)', marginTop: '4px' }}>{formatCurrencyPen(summary.totalExpected)}</div>
            </div>
            <div className="card" style={{ padding: '16px' }}>
              <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>Total arqueo declarado</span>
              <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '4px' }}>{formatCurrencyPen(summary.totalDeclared)}</div>
            </div>
            <div className="card" style={{ padding: '16px' }}>
              <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>Diferencia de conciliación</span>
              <div style={{ fontSize: '20px', fontWeight: 800, color: summary.variance < 0 ? 'var(--color-danger)' : 'var(--color-success)', marginTop: '4px' }}>
                {formatCurrencyPen(summary.variance)}
              </div>
            </div>
          </div>
          <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr><th>Apertura</th><th>Fondo inicial</th><th>Esperado sistema</th><th>Declarado cierre</th><th>Diferencia</th><th>Estado</th></tr>
              </thead>
              <tbody>
                {registers.map((r) => {
                  const exp = Number(r.expected_closing_pen || 0);
                  const dec = r.declared_closing_pen != null ? Number(r.declared_closing_pen) : null;
                  const diff = dec != null ? dec - exp : null;
                  return (
                    <tr key={r.id}>
                      <td>{r.opened_by}</td>
                      <td>{formatCurrencyPen(r.opening_amount_pen)}</td>
                      <td style={{ fontWeight: 700, color: 'var(--color-gold)' }}>{formatCurrencyPen(exp)}</td>
                      <td>{dec != null ? formatCurrencyPen(dec) : 'Pendiente de cierre'}</td>
                      <td style={{ color: diff != null && diff < 0 ? 'var(--color-danger)' : 'var(--color-success)', fontWeight: 700 }}>
                        {diff != null ? formatCurrencyPen(diff) : '—'}
                      </td>
                      <td><Badge variant={r.status === 'ABIERTA' ? 'success' : 'neutral'}>{r.status}</Badge></td>
                    </tr>
                  );
                })}
                {registers.length === 0 && (
                  <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--color-text-muted)' }}>Sin registros contables en esta sede.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>
          {!openReg ? (
            canOperateCash ? (
              <form className="card" onSubmit={handleOpen} style={{ padding: '20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', alignItems: 'end' }}>
                <div>
                  <label className="form-label">Monto de apertura (PEN)</label>
                  <input type="number" min="0" step="0.01" className="form-input" value={openingAmountPen} onChange={(e) => setOpeningAmountPen(e.target.value)} required />
                </div>
                <div>
                  <label className="form-label">Observaciones</label>
                  <input className="form-input" placeholder="Turno mañana / tarde" value={notes} onChange={(e) => setNotes(e.target.value)} />
                </div>
                <Button type="submit" variant="primary">Abrir Caja de Sede</Button>
              </form>
            ) : (
              <Alert variant="warning" message="Solo personal autorizado de caja puede abrir turno operativo." />
            )
          ) : (
            <div className="card" style={{ padding: '20px', display: 'grid', gap: '16px', border: '1px solid var(--color-gold-border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <Badge variant="success">CAJA ABIERTA</Badge>
                  <h2 style={{ margin: '6px 0 0', fontSize: '18px' }}>
                    Saldo Esperado Actual: <span style={{ color: 'var(--color-gold)' }}>{formatCurrencyPen(openReg.expected_closing_pen)}</span>
                  </h2>
                  <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>Apertura por {openReg.opened_by} · Fondo inicial {formatCurrencyPen(openReg.opening_amount_pen)}</span>
                </div>
                {canOperateCash && (
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <input type="number" min="0" step="0.01" className="form-input" style={{ width: '160px' }} placeholder="Arqueo S/" value={declaredClose} onChange={(e) => setDeclaredClose(e.target.value)} />
                    <Button variant="secondary" onClick={handleClose}>Cerrar Caja</Button>
                  </div>
                )}
              </div>

              {canOperateCash && (
                <form onSubmit={handleMovement} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', alignItems: 'end' }}>
                  <select className="form-select" value={movForm.movementType} onChange={(e) => setMovForm({ ...movForm, movementType: e.target.value })}>
                    <option value="INGRESO">INGRESO (+)</option>
                    <option value="EGRESO">EGRESO (-)</option>
                  </select>
                  <select className="form-select" value={movForm.paymentMethod} onChange={(e) => setMovForm({ ...movForm, paymentMethod: e.target.value })}>
                    <option value="EFECTIVO">Efectivo</option>
                    <option value="YAPE">Yape / Plin</option>
                    <option value="POS">Tarjeta POS</option>
                  </select>
                  <input type="number" min="0.01" step="0.01" className="form-input" placeholder="Monto S/" value={movForm.amountPen} onChange={(e) => setMovForm({ ...movForm, amountPen: e.target.value })} required />
                  <input className="form-input" placeholder="Concepto obligatorio *" value={movForm.concept} onChange={(e) => setMovForm({ ...movForm, concept: e.target.value })} required />
                  <Button type="submit" variant="primary">Registrar Movimiento</Button>
                </form>
              )}
            </div>
          )}

          <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr><th>Responsable Apertura</th><th>Inicial</th><th>Esperado</th><th>Declarado</th><th>Estado</th><th>Cierre</th></tr>
              </thead>
              <tbody>
                {registers.map((r) => (
                  <tr key={r.id}>
                    <td>{r.opened_by}</td>
                    <td>{formatCurrencyPen(r.opening_amount_pen)}</td>
                    <td style={{ fontWeight: 700, color: 'var(--color-gold)' }}>{formatCurrencyPen(r.expected_closing_pen)}</td>
                    <td>{r.declared_closing_pen != null ? formatCurrencyPen(r.declared_closing_pen) : '—'}</td>
                    <td><Badge variant={r.status === 'ABIERTA' ? 'success' : 'neutral'}>{r.status}</Badge></td>
                    <td style={{ fontSize: '12px' }}>{r.closed_by || 'En curso'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
