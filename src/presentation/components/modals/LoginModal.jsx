// ==============================================================================
// GYM VIP — Pantalla de Acceso al Sistema (Login Centrado Sobrio)
// Tarjeta centrada sobre fondo del atleta con estética luxury dark & gold
// ==============================================================================

import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { Alert } from '../common/Alert.jsx';
import { Button } from '../common/Button.jsx';
import { Icon } from '../common/Icons.jsx';
import athleteImg from '../../assets/hero-athlete.jpg';
import { GymVipLogo } from '../common/GymVipLogo.jsx';

export default function LoginModal() {
  const { login, verifyMfaLogin, cancelMfaChallenge, mfaChallenge, loading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      if (mfaChallenge) {
        await verifyMfaLogin(mfaCode);
      } else {
        await login(email, password);
      }
    } catch (err) {
      if (err?.status === 429 || err?.message?.includes('429') || err?.message?.toLowerCase().includes('demasiados')) {
        setError('Demasiados intentos fallidos. Su acceso ha sido bloqueado temporalmente por seguridad (5 minutos).');
      } else if (err?.status === 401) {
        setError(mfaChallenge
          ? 'Código TOTP o código de recuperación inválido o expirado.'
          : 'Credenciales de acceso incorrectas o cuenta inhabilitada.');
      } else if (err?.status) {
        setError(`El servidor rechazó el acceso (HTTP ${err.status}). Intente nuevamente en unos momentos.`);
      } else if (err?.message?.includes('obligatorio') || err?.message?.includes('formato válido') || err?.message?.includes('MFA')) {
        setError(err.message);
      } else {
        setError('No se pudo conectar con el servidor. Revise su conexión e intente nuevamente.');
      }
    }
  };

  return (
    <div
      className="login-fullscreen-wrapper"
      style={{ backgroundImage: `url(${athleteImg})` }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-title"
    >
      <div className="login-backdrop-overlay" />

      <div className="login-centered-card">
        {/* Encabezado Institucional con Logo Sobrio */}
        <div className="login-brand-header">
          <div className="login-brand-logo-mark" aria-hidden="true">
            <GymVipLogo size={52} animated={loading} idSuffix="login" />
          </div>
          <h1 id="login-title" className="login-brand-title">GYM VIP</h1>
          <p className="login-brand-tagline">CENTRO DE ENTRENAMIENTO EXCLUSIVO</p>
          <div className="login-header-divider" />
        </div>

        <div className="login-card-intro">
          <h2 className="login-section-title">{mfaChallenge ? 'Verificación MFA Requerida' : 'Portal Operativo'}</h2>
          <p className="login-section-desc">
            {mfaChallenge
              ? `Cuenta: ${mfaChallenge.email}. Ingrese el código de 6 dígitos de su app autenticadora o un código de recuperación.`
              : 'Ingrese sus credenciales autorizadas de colaborador para acceder a la administración.'}
          </p>
        </div>

        {error && (
          <Alert
            variant="danger"
            message={error}
            onClose={() => setError(null)}
          />
        )}

        {/* Formulario de Acceso Directo o Paso 2 MFA */}
        <form onSubmit={handleSubmit} className="login-clean-form" noValidate>
          {mfaChallenge ? (
            <>
              <div className="form-group">
                <label className="form-label" htmlFor="login-mfa-code">
                  Código TOTP o Código de Recuperación
                </label>
                <div className="input-with-icon">
                  <span className="input-icon" aria-hidden="true">
                    <Icon name="shield-check" size={16} color="var(--color-gold)" />
                  </span>
                  <input
                    id="login-mfa-code"
                    type="text"
                    inputMode="text"
                    className="form-input with-left-icon"
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder="123456 ó XXXX-XXXX"
                    autoFocus
                    required
                  />
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                disabled={loading || !mfaCode.trim()}
                className="login-submit-button"
                style={{ width: '100%', marginTop: '20px', minHeight: '46px', fontSize: '15px' }}
              >
                {loading ? 'Verificando código...' : 'Verificar y Acceder'}
              </Button>

              <Button
                type="button"
                variant="secondary"
                disabled={loading}
                onClick={() => {
                  setMfaCode('');
                  setError(null);
                  cancelMfaChallenge();
                }}
                style={{ width: '100%', marginTop: '10px', minHeight: '40px', fontSize: '13px' }}
              >
                Volver / Cambiar cuenta
              </Button>
            </>
          ) : (
            <>
          <div className="form-group">
            <label className="form-label" htmlFor="login-email">
              Correo Institucional
            </label>
            <div className="input-with-icon">
              <span className="input-icon" aria-hidden="true">
                <Icon name="user" size={16} color="var(--color-gold)" />
              </span>
              <input
                id="login-email"
                type="email"
                className="form-input with-left-icon"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="colaborador@vipcenterfit.pe"
                required
                autoComplete="email"
                autoFocus
              />
            </div>
          </div>

          <div className="form-group" style={{ marginTop: '16px' }}>
            <label className="form-label" htmlFor="login-password">
              Contraseña
            </label>
            <div className="input-with-icon" style={{ position: 'relative' }}>
              <span className="input-icon" aria-hidden="true">
                <Icon name="shield-check" size={16} color="var(--color-gold)" />
              </span>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                className="form-input with-left-icon with-right-icon"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                required
                autoComplete="current-password"
                style={{ paddingRight: '42px' }}
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                style={{
                  position: 'absolute',
                  right: '8px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--color-text-secondary)',
                  cursor: 'pointer',
                  padding: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 'var(--radius-sm)',
                }}
              >
                <Icon name={showPassword ? 'eye-off' : 'eye'} size={18} color="var(--color-text-muted)" />
              </button>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            disabled={loading}
            className="login-submit-button"
            style={{ width: '100%', marginTop: '24px', minHeight: '46px', fontSize: '15px' }}
          >
            {loading ? 'Validando credenciales...' : 'Iniciar Sesión'}
          </Button>

          <div style={{ textAlign: 'center', marginTop: '16px' }}>
            <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
              ¿Olvidó su contraseña o requiere acceso? Contacte a la administración del gimnasio.
            </span>
          </div>
            </>
          )}
        </form>

        {/* Nota Institucional de Seguridad */}
        <div className="login-footer-notice">
          <span className="security-bullet" aria-hidden="true">•</span>
          <span>Acceso restringido a colaboradores auditados. Sesión protegida por política de aislamiento.</span>
        </div>
      </div>
    </div>
  );
}
