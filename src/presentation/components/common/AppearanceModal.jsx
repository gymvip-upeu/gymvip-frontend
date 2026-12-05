// ==============================================================================
// GYM VIP — Panel Unificado de Apariencia, Accesibilidad y Preferencias Visuales
// Agrupa tema, tamaño de texto, contraste, animaciones, vista previa real y timestamp
// ==============================================================================

import React, { useEffect, useRef } from 'react';
import { Box, Button, Portal, useMediaQuery } from '@mui/material';
import { useThemePreferences } from '../../contexts/ThemeContext.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { Icon } from './Icons.jsx';
import { Badge } from './Badge.jsx';

function formatSavedLima(isoString) {
  if (!isoString) return 'Sin cambios guardados aún en esta sesión';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return 'Guardado recientemente';
  return `Guardado a las ${parsed.toLocaleTimeString('es-PE', {
    timeZone: 'America/Lima',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })} · Lima`;
}

export function AppearanceModal({ isOpen, onClose, triggerRef = null, notifications }) {
  const { preferences, effectiveTheme, updatePreferences, resetPreferences } = useThemePreferences();
  const { user } = useAuth();
  const panelRef = useRef(null);
  const isMobile = useMediaQuery('(max-width: 600px)');

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        triggerRef?.current?.focus?.();
      }
    };

    const handleClickOutside = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        const settingsBtn = document.querySelector('.header-icon-btn[aria-label="Ajustes de apariencia"]');
        if (settingsBtn && settingsBtn.contains(e.target)) return;
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose, triggerRef]);

  if (!isOpen) return null;

  const currentTheme = preferences?.theme || 'soft';
  const currentFontSize = preferences?.fontSize || 'system';
  const currentContrast = preferences?.contrast || 'normal';
  const currentMotion = preferences?.reducedMotion || 'system';

  return (
    <Portal disablePortal={!isMobile}>
    <div
      ref={panelRef}
      className="appearance-dropdown-panel"
      role="dialog"
      aria-modal="false"
      aria-label="Panel de Ajustes de Apariencia y Accesibilidad"
    >
      <div className="appearance-dropdown-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          <span style={{ color: 'var(--color-gold)', flexShrink: 0 }} aria-hidden="true">
            <Icon name="settings" size={17} />
          </span>
          <div style={{ minWidth: 0 }}>
            <h3 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 700, margin: 0, color: 'var(--color-text-primary)' }}>
              Apariencia y Accesibilidad
            </h3>
            <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', display: 'block' }}>
              {formatSavedLima(preferences?.savedAt)}
            </span>
          </div>
        </div>

        <button
          type="button"
          className="btn-action-icon"
          onClick={() => {
            onClose();
            triggerRef?.current?.focus?.();
          }}
          aria-label="Cerrar ajustes de apariencia"
          title="Cerrar ajustes"
          style={{ width: '32px', height: '32px', flexShrink: 0, color: 'var(--color-text-primary)' }}
        >
          <Icon name="x-circle" size={16} />
        </button>
      </div>

      <div className="appearance-dropdown-body">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', fontSize: '12px', color: 'var(--color-text-secondary)', flexWrap: 'wrap' }}>
          <span>Cuenta</span>
          <Badge variant="gold" style={{ fontSize: '11px', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {user?.email || 'Sesión actual'}
          </Badge>
        </div>

        {/* 1. Tema Visual */}
        <section aria-labelledby="appearance-theme-title">
          <h4 id="appearance-theme-title" className="appearance-section-label">
            Tema visual ({effectiveTheme === 'light' ? 'Claro activo' : effectiveTheme === 'soft' ? 'Oscuro suave activo' : effectiveTheme === 'mobile' ? 'Azul móvil activo' : 'Oscuro clásico activo'})
          </h4>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
            {[
              { id: 'soft', label: 'Oscuro suave', icon: 'moon', desc: 'Pizarra y oro' },
              { id: 'mobile', label: 'Azul móvil', icon: 'monitor', desc: 'Paleta de la app' },
              { id: 'light', label: 'Claro', icon: 'sun', desc: 'Luminoso' },
              { id: 'system', label: 'Sistema', icon: 'monitor', desc: 'Del SO' },
              ...(currentTheme === 'dark' ? [{ id: 'dark', label: 'Oscuro clásico', icon: 'moon', desc: 'Tu ajuste anterior' }] : []),
            ].map((opt) => {
              const isSelected = currentTheme === opt.id;
              return (
                <Button
                  key={opt.id}
                  type="button"
                  onClick={() => updatePreferences({ theme: opt.id })}
                  variant="outlined"
                  sx={{ flexDirection: 'column', gap: 0.5, p: 1, minHeight: 76, textTransform: 'none', borderColor: isSelected ? 'primary.light' : 'divider', bgcolor: isSelected ? 'background.default' : 'background.paper', '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.light', outlineOffset: 2 } }}
                  aria-pressed={isSelected}
                >
                  <span style={{ color: isSelected ? 'var(--color-gold)' : 'var(--color-text-secondary)' }}>
                    <Icon name={opt.icon} size={17} />
                  </span>
                  <span style={{ fontSize: '12px', fontWeight: isSelected ? 700 : 500, color: 'var(--color-text-primary)' }}>
                    {opt.label}
                  </span>
                  <span style={{ fontSize: '10px', color: 'var(--color-text-muted)' }}>
                    {opt.desc}
                  </span>
                </Button>
              );
            })}
          </Box>
          <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: 8 }}>Sistema sigue el modo claro u oscuro de tu equipo. Oscuro suave usa una paleta pizarra propia. Azul móvil comparte los colores de la app.</p>
        </section>

        {/* 2. Tamaño de Texto (Respeta escala del sistema) */}
        <section aria-labelledby="appearance-font-title">
          <h4 id="appearance-font-title" className="appearance-section-label">
            Tamaño de texto
          </h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
            {[
              { id: 'system', label: 'Sistema', desc: 'Escala SO' },
              { id: 'normal', label: 'Estándar', desc: '14 px' },
              { id: 'large', label: 'Ampliado', desc: '16 px+' },
            ].map((opt) => {
              const isSelected = currentFontSize === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updatePreferences({ fontSize: opt.id })}
                  className={`theme-option-card ${isSelected ? 'active' : ''}`}
                  aria-pressed={isSelected}
                >
                  <span style={{ fontSize: '12px', fontWeight: isSelected ? 700 : 500, color: 'var(--color-text-primary)' }}>
                    {opt.label}
                  </span>
                  <span style={{ fontSize: '10px', color: 'var(--color-text-muted)' }}>
                    {opt.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. Contraste y Movimientos */}
        <section aria-labelledby="appearance-a11y-title">
          <h4 id="appearance-a11y-title" className="appearance-section-label">
            Contraste y animaciones
          </h4>
          <div style={{ display: 'grid', gap: '8px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
              {[
                { id: 'normal', label: 'Contraste normal', desc: 'Colores habituales' },
                { id: 'high', label: 'Alto contraste', desc: 'Bordes reforzados' },
              ].map((opt) => {
                const isSelected = currentContrast === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updatePreferences({ contrast: opt.id })}
                    className={`theme-option-card ${isSelected ? 'active' : ''}`}
                    aria-pressed={isSelected}
                  >
                    <span style={{ fontSize: '12px', fontWeight: isSelected ? 700 : 500, color: 'var(--color-text-primary)' }}>
                      {opt.label}
                    </span>
                    <span style={{ fontSize: '10px', color: 'var(--color-text-muted)' }}>
                      {opt.desc}
                    </span>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
              {[
                { id: 'system', label: 'Movimiento SO', desc: 'Según equipo' },
                { id: 'normal', label: 'Fluido', desc: 'Transiciones' },
                { id: 'reduce', label: 'Reducido', desc: 'Sin movimiento' },
              ].map((opt) => {
                const isSelected = currentMotion === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updatePreferences({ reducedMotion: opt.id })}
                    className={`theme-option-card ${isSelected ? 'active' : ''}`}
                    aria-pressed={isSelected}
                  >
                    <span style={{ fontSize: '11px', fontWeight: isSelected ? 700 : 500, color: 'var(--color-text-primary)' }}>
                      {opt.label}
                    </span>
                    <span style={{ fontSize: '10px', color: 'var(--color-text-muted)' }}>
                      {opt.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {notifications && <section aria-labelledby="appearance-notification-title">
          <h4 id="appearance-notification-title" className="appearance-section-label">Sonido de notificaciones</h4>
          <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginBottom: 8 }}>Solo para avisos nuevos con la sesión abierta. Requiere tu permiso y activación en este navegador.</p>
          <button type="button" className="btn btn-secondary btn-sm" aria-pressed={preferences.notificationSound} onClick={notifications.toggleSound}>{preferences.notificationSound ? 'Desactivar sonido' : 'Activar sonido'}</button>
          {preferences.notificationSound && <button type="button" className="btn btn-secondary btn-sm" onClick={notifications.activateSound}>Permitir sonido en esta sesión</button>}
          {notifications.soundStatus && <p role="status" style={{ fontSize: 'var(--font-size-xs)', marginTop: 8 }}>{notifications.soundStatus}</p>}
        </section>}

        {/* 4. Vista Previa en Vivo con Tokens Reales */}
        <section aria-labelledby="appearance-preview-title">
          <h4 id="appearance-preview-title" className="appearance-section-label">
            Vista previa
          </h4>
          <div className="appearance-live-preview">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 'var(--font-size-base)', color: 'var(--color-text-primary)' }}>
                Socio VIP · Tarjeta Activa
              </strong>
              <Badge variant="success">VIGENTE</Badge>
            </div>
            <p style={{ margin: '6px 0 10px 0', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
              Así se mostrarán el texto y los controles con tus preferencias.
            </p>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-gold)', fontWeight: 700 }}>
                Sede Central · Lima
              </span>
              <span className="appearance-preview-pill">Acción legible</span>
            </div>
          </div>
        </section>
      </div>

      <div className="appearance-dropdown-footer" style={{ gap: '8px', flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={resetPreferences}
          style={{ minHeight: '30px', fontSize: '11px' }}
        >
          Restaurar valores
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => {
            onClose();
            triggerRef?.current?.focus?.();
          }}
          style={{ minHeight: '30px', fontSize: '12px', padding: '4px 14px' }}
        >
          Listo
        </button>
      </div>
    </div>
    </Portal>
  );
}

export const AppearanceDropdown = AppearanceModal;
export default AppearanceModal;
