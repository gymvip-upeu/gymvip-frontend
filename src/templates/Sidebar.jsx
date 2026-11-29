// ==============================================================================
// GYM VIP — Plantilla: Sidebar Reorganizado por Dominios Funcionales
// Incluye bloque de sesión compacto con popover accesible por teclado/Escape
// ==============================================================================

import React, { useState, useEffect, useRef } from 'react';
import { Badge } from '../components/common/Badge';
import { Icon } from '../components/common/Icons';
import { getReadableRoleLabel, getUserDisplayName, getUserInitials } from '../services/moduleCatalog';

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
  const [menuQuery, setMenuQuery] = useState('');
  const [sessionMenuOpen, setSessionMenuOpen] = useState(false);
  const sessionTriggerRef = useRef(null);
  const sessionMenuRef = useRef(null);

  const [expandedGroups, setExpandedGroups] = useState(() => {
    try {
      const saved = localStorage.getItem('gymvip_sidebar_expanded_groups');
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
      if (group.items && group.items.some((it) => it.id === currentView)) {
        setExpandedGroups((prev) => {
          if (prev[group.id]) return prev;
          const next = { ...prev, [group.id]: true };
          try {
            localStorage.setItem('gymvip_sidebar_expanded_groups', JSON.stringify(next));
          } catch {}
          return next;
        });
        break;
      }
    }
  }, [currentView, navigationGroups]);

  useEffect(() => {
    if (!sessionMenuOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setSessionMenuOpen(false);
        sessionTriggerRef.current?.focus();
      }
    };
    const handlePointerOutside = (event) => {
      if (
        sessionMenuRef.current && !sessionMenuRef.current.contains(event.target) &&
        sessionTriggerRef.current && !sessionTriggerRef.current.contains(event.target)
      ) {
        setSessionMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerOutside);
    };
  }, [sessionMenuOpen]);

  const toggleGroup = (groupId) => {
    setExpandedGroups((prev) => {
      const next = { ...prev, [groupId]: !prev[groupId] };
      try {
        localStorage.setItem('gymvip_sidebar_expanded_groups', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const renderSingleItem = (item, isSubItem = false) => {
    const isOpGroup = item.id === 'operations' && ['operations', 'memberships', 'coverage', 'verification'].includes(currentView);
    const isActive = currentView === item.id || isOpGroup;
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
  const contextLabel = scope?.organizationName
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
        id="app-sidebar"
        className={`app-sidebar ${isCollapsed ? 'collapsed' : ''} ${isMobileOpen ? 'mobile-open' : ''}`}
        aria-label="Menú principal de navegación por dominios"
      >
        <div className="sidebar-top">
          <div className="sidebar-brand">
            {!isCollapsed && (
              <div className="brand-text">
                <span className="brand-title">GYM <b>VIP</b></span>
                <span className="brand-sub">VIP CENTER FIT · LUXURY FITNESS</span>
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
            const hasActiveChild = group.items.some((it) => it.id === currentView);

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

        {/* Bloque Compacto de Sesión + Popover Accesible (incluye modo plegado) */}
        <div className="sidebar-bottom" style={{ position: 'relative' }}>
          {sessionMenuOpen && (
            <div
              ref={sessionMenuRef}
              className={`session-popover ${isCollapsed ? 'is-collapsed-anchor' : ''}`}
              role="dialog"
              aria-label="Opciones de sesión y perfil"
            >
              <div className="session-popover-identity">
                <strong style={{ fontSize: '13px', color: 'var(--color-text-primary)', wordBreak: 'break-word' }}>
                  {displayName}
                </strong>
                <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)', wordBreak: 'break-all' }}>
                  {user?.email || 'Sin correo'}
                </span>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
                  <Badge variant="gold" style={{ fontSize: '10px' }}>{roleLabel}</Badge>
                </div>
                <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                  Contexto: {contextLabel}
                </span>
              </div>

              <div className="session-popover-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ width: '100%', justifyContent: 'flex-start' }}
                  onClick={() => {
                    setSessionMenuOpen(false);
                    onOpenProfile();
                  }}
                >
                  <Icon name="user" size={15} />
                  <span>Mi perfil</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ width: '100%', justifyContent: 'flex-start', color: 'var(--color-danger)' }}
                  onClick={() => {
                    setSessionMenuOpen(false);
                    onLogout();
                  }}
                >
                  <Icon name="log-out" size={15} color="var(--color-danger)" />
                  <span>Cerrar sesión</span>
                </button>
              </div>
            </div>
          )}

          <button
            ref={sessionTriggerRef}
            type="button"
            className={`user-info-box user-profile-trigger session-trigger-row ${isCollapsed ? 'is-collapsed' : ''}`}
            onClick={() => setSessionMenuOpen((prev) => !prev)}
            aria-expanded={sessionMenuOpen}
            aria-haspopup="dialog"
            aria-label={`Menú de sesión de ${displayName} (${roleLabel})`}
            title={isCollapsed ? `${displayName} · ${roleLabel}` : 'Abrir opciones de sesión y perfil'}
          >
            <span className="session-avatar-initials" aria-hidden="true">
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} alt="" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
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

          <button
            type="button"
            className="btn btn-secondary btn-sm sidebar-logout-btn"
            onClick={onLogout}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
          >
            <Icon name="log-out" size={16} color="var(--color-danger)" />
            {!isCollapsed && <span>Cerrar sesión</span>}
          </button>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
