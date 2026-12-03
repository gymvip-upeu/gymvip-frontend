// ==============================================================================
// GYM VIP — Plantilla: Header Compacto con Estilo Luxury Dark & Gold
// Incluye Accesos a Notificaciones y Ajustes de Apariencia
// ==============================================================================

import React, { useRef, useState } from 'react';
import { Badge as MuiBadge } from '@mui/material';
import { useBellNotifications } from '../components/common/useBellNotifications.js';
import { gymVipDesignTokens } from '../theme/gymVipMuiTheme.js';
import { Icon } from '../components/common/Icons.jsx';
import { NotificationsModal } from '../components/common/NotificationsModal.jsx';
import { AppearanceModal } from '../components/common/AppearanceModal.jsx';
import { GymVipLogo } from '../components/common/GymVipLogo.jsx';

export function Header({
  title = 'Panel de Control Principal',
  subtitle = 'VIP CENTER FIT · LUXURY FITNESS',
  onOpenMobileMenu,
  onNavigate,
  scope,
}) {
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isAppearanceOpen, setIsAppearanceOpen] = useState(false);
  const bellRef = useRef(null);
  const appearanceRef = useRef(null);
  const feed = useBellNotifications(scope);

  return (
    <>
      <header className="app-header">
        <div className="header-identity" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          {/* Botón Hamburger para Móvil */}
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={onOpenMobileMenu}
            aria-label="Abrir menú de navegación"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="4" x2="20" y1="12" y2="12" />
              <line x1="4" x2="20" y1="6" y2="6" />
              <line x1="4" x2="20" y1="18" y2="18" />
            </svg>
          </button>

          {/* Logotipo Vectorial Institucional GYM VIP */}
          <div className="header-brand-mark" aria-hidden="true">
            <GymVipLogo size={36} idSuffix="header" />
          </div>

          <div className="header-heading">
            <span className="header-subtitle">{subtitle}</span>
            <h2 className="header-title" title={title}>{title}</h2>
          </div>
        </div>

        {/* Acciones de Esquina Superior Derecha: Notificaciones y Apariencia */}
        <div className="header-actions" style={{ display: 'flex', alignItems: 'center', gap: '10px', position: 'relative' }}>
          <button
            ref={bellRef}
            type="button"
            className="header-icon-btn"
            onClick={() => {
              setIsNotificationsOpen((prev) => !prev);
              setIsAppearanceOpen(false);
            }}
            aria-label={`Notificaciones, ${feed.unreadCount} sin leer`}
            title="Notificaciones"
            aria-expanded={isNotificationsOpen}
            aria-haspopup="true"
          >
            <MuiBadge badgeContent={feed.unreadCount} color="error" max={Number.MAX_SAFE_INTEGER} overlap="circular" sx={{ '& .MuiBadge-badge': { bgcolor: gymVipDesignTokens.notificationBadge, color: 'common.white' } }}><Icon name="bell" size={19} /></MuiBadge>
          </button>

          <button
            ref={appearanceRef}
            type="button"
            className="header-icon-btn"
            onClick={() => {
              setIsAppearanceOpen((prev) => !prev);
              setIsNotificationsOpen(false);
            }}
            aria-label="Ajustes de apariencia"
            title="Ajustes de apariencia"
            aria-expanded={isAppearanceOpen}
            aria-haspopup="true"
          >
            <Icon name="settings" size={19} />
          </button>

          {/* Panel Desplegable Anclado de Notificaciones */}
          <NotificationsModal
            feed={feed}
            triggerRef={bellRef}
            isOpen={isNotificationsOpen}
            onClose={() => setIsNotificationsOpen(false)}
            onNavigate={onNavigate}
          />

          {/* Popover Anclado de Apariencia y Preferencias Visuales */}
          <AppearanceModal
            notifications={feed}
            triggerRef={appearanceRef}
            isOpen={isAppearanceOpen}
            onClose={() => setIsAppearanceOpen(false)}
          />
        </div>
      </header>
    </>
  );
}

export default Header;
