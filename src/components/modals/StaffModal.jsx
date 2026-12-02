// ==============================================================================
// GYM VIP — Modal de Alta de Personal (HU-04)
// ==============================================================================

import React, { useEffect, useState } from 'react';
import { MenuItem, TextField } from '@mui/material';
import { httpClient } from '../../api/httpClient';
import { createStaffAccount } from '../../services/staffService';
import { ordinaryAssignableStaffRoles, validateOrdinaryStaffRole } from '../../validators/staffValidator';
import { Alert } from '../common/Alert';
import { Button } from '../common/Button';

export default function StaffModal({ scope, token, assignableRoles, onClose, onSuccess }) {
  const operationalRoles = ordinaryAssignableStaffRoles(assignableRoles);
  const organizationId = scope?.organizationId || '';
  const [branches, setBranches] = useState([]);
  const [branchId, setBranchId] = useState(scope?.branchId || '');
  const [branchesLoading, setBranchesLoading] = useState(true);
  const [branchesError, setBranchesError] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState(operationalRoles.find((item) => item.code === 'RECEPCION')?.code ?? operationalRoles[0]?.code ?? '');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const branchRequired = operationalRoles.find(item => item.code === role)?.level === 'BRANCH'
    || ['GERENTE_SEDE', 'RECEPCION', 'ENTRENADOR'].includes(role);
  useEffect(() => {
    const controller = new AbortController();
    setBranchesLoading(true); setBranchesError('');
    const query = organizationId ? '?' + new URLSearchParams({ organizationId }) : '';
    httpClient('/api/v1/enterprise/branches' + query, { signal: controller.signal }, token)
      .then(async response => {
        const body = await response.json().catch(() => null);
        if (!response.ok || !Array.isArray(body)) throw new Error(body?.message || 'No se pudieron consultar las sedes autorizadas.');
        if (!controller.signal.aborted) setBranches(body.filter(branch => branch.status === 'ACTIVO'
          && (!organizationId || branch.organizationId === organizationId)));
      })
      .catch(reason => { if (!controller.signal.aborted) setBranchesError(reason.message); })
      .finally(() => { if (!controller.signal.aborted) setBranchesLoading(false); });
    return () => controller.abort();
  }, [organizationId, token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);
    const roleError = validateOrdinaryStaffRole(role, assignableRoles);
    if (roleError) { setErrorMsg(roleError); return; }
    if (branchRequired && !branchId || branchId && !branches.some(branch => branch.id === branchId)) {
      setErrorMsg('Selecciona una sede activa de la empresa para este colaborador.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        organizationId: organizationId || undefined,
        branchId: branchId || null,
        email,
        password,
        role,
        firstName,
        lastName,
        phone,
      };

      const result = await createStaffAccount(payload, token);
      onSuccess(result);
    } catch (err) {
      setErrorMsg(err.message || 'Error al crear la cuenta de personal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="staff-modal-title">
      <div className="modal-content" style={{ maxWidth: '480px', padding: '32px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
          <div>
            <span className="badge badge-gold" style={{ fontSize: '11px', marginBottom: '6px' }}>
              ALTA DE COLABORADOR
            </span>
            <h2 id="staff-modal-title" style={{ fontSize: 'var(--font-size-xl)', fontWeight: 700, margin: '2px 0' }}>
              Alta de Personal
            </h2>
            <p style={{ color: 'var(--color-text-secondary)', fontSize: '13px' }}>
              Registra la cuenta en la empresa seleccionada y comparte su contraseña inicial mediante un canal privado.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            aria-label="Cerrar modal"
            style={{ minHeight: '36px', minWidth: '36px', padding: '6px' }}
          >
            ✕
          </button>
        </div>

        {errorMsg && <Alert variant="danger" message={errorMsg} onClose={() => setErrorMsg(null)} />}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="staff-first-name">Nombres</label>
            <input id="staff-first-name" className="form-input" maxLength={120} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="staff-last-name">Apellidos</label>
            <input id="staff-last-name" className="form-input" maxLength={120} value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="staff-phone">Teléfono</label>
            <input id="staff-phone" className="form-input" type="tel" maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="staff-email">
              Correo Institucional *
            </label>
            <input
              id="staff-email"
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="colaborador@vipcenterfit.pe"
              required
              autoFocus
            />
          </div>

          <div className="form-group" style={{ marginTop: '16px' }}>
            <label className="form-label" htmlFor="staff-password">
              Contraseña Inicial *
            </label>
            <input
              id="staff-password"
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
              required
            />
          </div>

          <div className="form-group" style={{ marginTop: '16px' }}>
            <label className="form-label" htmlFor="staff-role">
              Rol Operativo *
            </label>
            <select
              id="staff-role"
              className="form-input"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              {operationalRoles.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.displayName}
                </option>
              ))}
            </select>
          </div>

          <TextField select fullWidth label="Sede asignada" value={branchId} required={branchRequired}
            disabled={submitting || branchesLoading || Boolean(branchesError)}
            onChange={event => setBranchId(event.target.value)}
            helperText={branchesError || (branchesLoading ? 'Consultando sedes…' : branchRequired ? 'El rol opera en esta sede.' : 'Los roles corporativos pueden abarcar toda la empresa.')}
            error={Boolean(branchesError)} sx={{ mt: 2 }}>
            <MenuItem value="">Sin sede específica</MenuItem>
            {branches.map(branch => <MenuItem key={branch.id} value={branch.id}>{branch.name}</MenuItem>)}
          </TextField>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '28px' }}>
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={submitting || !role || branchesLoading || Boolean(branchesError) || (branchRequired && !branchId)}
            >
              {submitting ? 'Creando Cuenta...' : 'Registrar Colaborador'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
