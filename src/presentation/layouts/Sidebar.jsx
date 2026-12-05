import { useApplicationServices } from '../contexts/ApplicationContext.jsx';
// ==============================================================================
// GYM VIP — Plantilla: Sidebar Reorganizado por Dominios Funcionales
// Identidad compacta con acceso a perfil y una sola acción de salida
// ==============================================================================

import React, { useState, useEffect } from 'react';
import { isSuperAdminAccount } from '../../domain/policy/permissionsService.js';
import { navigationItemMatches } from '../../domain/policy/configurationNavigation.js';
import { IconButton, Tooltip } from '@mui/material';
import { Icon } from '../components/common/Icons.jsx';
import ProfileImage from '../pages/profile/ProfileImage.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { getReadableRoleLabel, getUserDisplayName, getUserInitials } from '../../domain/model/moduleCatalog.js';

export function Sidebar({
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
  currentView,
  onNavigate,
  navigationGroups = [],
  directItems = [],
  user,
  scope = null,
  onOpenProfile,
  onLogout,
}) {
  const { readLocalSetting, writeLocalSetting } = useApplicationServices().uiPreferences;

  const { token } = useAuth();
  const [menuQuery, setMenuQuery] = useState('');
  const [isMobile, setIsMobile] = useState(() => globalThis.matchMedia?.('(max-width: 768px)').matches ?? false);
  useEffect(() => {
    const media = globalThis.matchMedia?.('(max-width: 768px)');
    if (!media) return undefined;
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const [expandedGroups, setExpandedGroups] = useState(() => {
    try {
      const saved = readLocalSetting('gymvip_sidebar_expanded_groups');
      return saved ? JSON.parse(saved) : { members: true, operations: true, sales: true };
    } catch {
      return { members: true, operations: true, sales: true };
    }
  });

  const normalizedQuery = menuQuery.trim().toLowerCase();
  const visibleGroups = normalizedQuery
    ? navigationGroups
        .map((group) => ({
          ...group,
          items: (group.items || []).filter(
            (it) =>
              it.label.toLowerCase().includes(normalizedQuery) ||
              group.label.toLowerCase().includes(normalizedQuery)
          ),
        }))
        .filter((group) => group.items.length > 0)
    : navigationGroups;

  useEffect(() => {
    if (!currentView) return;
    for (const group of navigationGroups) {
      if (group.activeViews?.includes(currentView) || (group.items && group.items.some((it) => navigationItemMatches(it, currentView)))) {
        setExpandedGroups((prev) => {
          if (prev[group.id]) return prev;
          const next = { ...prev, [group.id]: true };
          try {
            writeLocalSetting('gymvip_sidebar_expanded_groups', JSON.stringify(next));
          } catch {}
          return next;
        });
        break;
      }
    }
  }, [currentView, navigationGroups]);

  const toggleGroup = (groupId) => {
    setExpandedGroups((prev) => {
      const next = { ...prev, [groupId]: !prev[groupId] };
      try {
        writeLocalSetting('gymvip_sidebar_expanded_groups', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const renderSingleItem = (item, isSubItem = false) => {
    const isOpGroup = item.id === 'operations' && ['operations', 'memberships', 'coverage', 'verification'].includes(currentView);
    const isActive = navigationItemMatches(item, currentView) || isOpGroup;
    const itemClass = isSubItem ? 'sidebar-sub-item' : 'sidebar-nav-item';

    return (
      <button
        key={item.id}
        type="button"
        className={`${itemClass} ${isActive ? 'active' : ''}`}
        onClick={() => onNavigate(item.id)}
        aria-current={isActive ? 'page' : undefined}
        aria-label={item.unavailable ? `${item.label} (próximamente)` : item.label}
        disabled={item.unavailable}
        title={item.unavailable ? 'Próximamente' : isCollapsed ? (item.title || item.label) : undefined}
      >
        <span className="nav-icon">
          <Icon
            name={item.iconName || 'home'}
            size={isSubItem ? 16 : 18}
            color={isActive ? 'var(--color-gold)' : 'var(--color-text-secondary)'}
          />
        </span>
        {!isCollapsed && <span className="nav-label">{item.label}</span>}
      </button>
    );
  };

  const displayName = getUserDisplayName(user);
  const roleLabel = getReadableRoleLabel(user);
  const initials = getUserInitials(user);
  const globalPlatform = isSuperAdminAccount(user) && !scope?.organizationId;
  const brandContext = globalPlatform ? 'PLATAFORMA PARA GIMNASIOS' : scope?.organizationName || user?.organizationName || 'GESTIÓN DE GIMNASIO';
  const contextLabel = globalPlatform ? 'Consola de plataforma' : scope?.organizationName
    ? `${scope.organizationName}${scope.branchName ? ` · ${scope.branchName}` : ''}`
    : user?.branchName || user?.organizationName || 'Sede asignada';

  return (
    <>
      {isMobileOpen && (
        <div
          className="drawer-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        inert={isMobile && !isMobileOpen ? '' : undefined}
        aria-hidden={isMobile && !isMobileOpen ? true : undefined}
        id="app-sidebar"
        className={`app-sidebar ${isCollapsed ? 'collapsed' : ''} ${isMobileOpen ? 'mobile-open' : ''}`}
        aria-label="Menú principal de navegación por dominios"
      >
        <div className="sidebar-top">
          <div className="sidebar-brand">
            {!isCollapsed && (
              <div className="brand-text">
                <span className="brand-title">GYM <b>VIP</b></span>
                <span className="brand-sub">{brandContext}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            className="sidebar-toggle-btn"
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? 'Expandir barra lateral' : 'Contraer barra lateral'}
            title={isCollapsed ? 'Expandir barra lateral' : 'Contraer barra lateral'}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ transform: isCollapsed ? 'rotate(180deg)' : 'none', transition: 'transform var(--transition-fast)' }}
              aria-hidden="true"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
        </div>

        <nav className="sidebar-nav">
          {!isCollapsed && (
            <div style={{ padding: '4px 10px 10px 10px' }}>
              <div className="input-with-icon" style={{ position: 'relative' }}>
                <span className="input-icon" aria-hidden="true" style={{ left: '10px' }}>
                  <Icon name="search" size={14} color="var(--color-text-muted)" />
                </span>
                <input
                  type="search"
                  className="form-input with-left-icon"
                  value={menuQuery}
                  onChange={(e) => setMenuQuery(e.target.value)}
                  placeholder="Filtrar módulo..."
                  aria-label="Filtrar módulos de navegación"
                  style={{ minHeight: '34px', fontSize: '12px', paddingRight: '10px' }}
                />
              </div>
            </div>
          )}

          {directItems.map((item) => renderSingleItem(item, false))}

          {visibleGroups.map((group) => {
            const isExpanded = normalizedQuery ? true : !!expandedGroups[group.id];
            const hasActiveChild = group.activeViews?.includes(currentView) || group.items.some((it) => navigationItemMatches(it, currentView));

            return (
              <div key={group.id} className="sidebar-nav-group-container">
                {!isCollapsed ? (
                  <button
                    type="button"
                    className={`sidebar-group-btn ${hasActiveChild ? 'has-active' : ''}`}
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={isExpanded}
                    aria-label={`Grupo ${group.label}`}
                  >
                    <span className="sidebar-group-left">
                      <Icon name={group.iconName || 'tag'} size={14} color={hasActiveChild ? 'var(--color-gold)' : 'currentColor'} />
                      <span>{group.label}</span>
                    </span>
                    <span className={`sidebar-group-chevron ${isExpanded ? '' : 'collapsed'}`}>
                      <Icon name="chevron-down" size={13} />
                    </span>
                  </button>
                ) : (
                  <div className="sidebar-group-btn" title={group.label} style={{ cursor: 'default' }}>
                    <Icon name={group.iconName || 'tag'} size={15} color={hasActiveChild ? 'var(--color-gold)' : 'var(--color-text-muted)'} />
                  </div>
                )}

                {(isExpanded || isCollapsed) && (
                  <div className="sidebar-group-items" role="group" aria-label={group.label}>
                    {group.items.map((subItem) => renderSingleItem(subItem, !isCollapsed))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-session-row">
            <button
              type="button"
              className={`user-info-box user-profile-trigger session-trigger-row ${isCollapsed ? 'is-collapsed' : ''}`}
              onClick={onOpenProfile}
              aria-label={'Mi perfil de ' + displayName + ' (' + roleLabel + ')'}
              title={'Mi perfil · ' + displayName + ' · ' + roleLabel}
            >
              <span className="session-avatar-initials" aria-hidden="true">
                {user?.avatarUrl ? (
                  <ProfileImage key={`${token}:${user.updatedAt || ''}`} src={user.avatarUrl} token={token} alt="" sx={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                ) : (
                  initials
                )}
              </span>
              {!isCollapsed && (
                <span className="session-meta-text">
                  <span className="session-display-name">{displayName}</span>
                  <span className="session-role-line">{roleLabel}</span>
                  <span className="session-context-line">{contextLabel}</span>
                </span>
              )}
            </button>

            <Tooltip title="Cerrar sesión" placement="top">
              <IconButton
                type="button"
                onClick={onLogout}
                aria-label="Cerrar sesión"
                sx={{
                  color: 'var(--color-danger)',
                  border: '1px solid currentColor',
                  borderRadius: 2,
                  width: 44,
                  height: 44,
                  flexShrink: 0,
                  alignSelf: isCollapsed ? 'center' : 'flex-end',
                  '&:hover': { backgroundColor: 'var(--color-danger-bg)' },
                }}
              >
                <Icon name="log-out" size={20} color="currentColor" />
              </IconButton>
            </Tooltip>
          </div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
