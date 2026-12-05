import React, { useEffect, useRef } from 'react';
import { Alert, Button, Chip, Stack, Typography } from '@mui/material';
import { Icon } from './Icons.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { hasPermission } from '../../../domain/policy/permissionsService.js';

export function NotificationsModal({ isOpen, onClose, onNavigate, feed, triggerRef }) {
  const panelRef = useRef(null);
  const { user } = useAuth();
  useEffect(() => {
    if (!isOpen) return undefined;
    feed.refresh();
    const key = event => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); triggerRef?.current?.focus(); } };
    const outside = event => { if (!panelRef.current?.contains(event.target) && !triggerRef?.current?.contains(event.target)) onClose(); };
    window.addEventListener('keydown', key); document.addEventListener('mousedown', outside);
    return () => { window.removeEventListener('keydown', key); document.removeEventListener('mousedown', outside); };
    // Refresh on opening; polling and read state belong to the header's shared session.
  }, [isOpen]);
  if (!isOpen) return null;
  return <div ref={panelRef} className="notifications-dropdown-panel" role="region" aria-label="Notificaciones">
    <div className="notifications-dropdown-header">
      <Typography component="h3" fontWeight={700}>Notificaciones · {feed.unreadCount} sin leer</Typography>
      <Stack direction="row" spacing={1}>
        <Button onClick={feed.refresh} disabled={feed.loading} aria-label="Actualizar notificaciones"><Icon name="refresh" size={16} /></Button>
        <Button onClick={() => { onClose(); triggerRef?.current?.focus(); }} aria-label="Cerrar notificaciones"><Icon name="x-circle" size={16} /></Button>
      </Stack>
    </div>
    {feed.error && <Alert severity="warning" action={<Button onClick={feed.refresh}>Reintentar</Button>}>{feed.error} Se conservan las últimas alertas disponibles.</Alert>}
    <div className="notifications-body" aria-busy={feed.loading}>
      {feed.extraInboxUnreadCount > 0 && <Typography sx={{ p: 2 }} variant="body2">Hay {feed.extraInboxUnreadCount} avisos adicionales sin leer fuera de esta vista reciente.</Typography>}
      {feed.loading && !feed.items.length && <Typography sx={{ p: 2 }} role="status">Consultando notificaciones…</Typography>}
      {feed.requiresCompany && <Typography sx={{ p: 2 }} variant="body2">Selecciona una empresa en Plataforma para consultar sus alertas operativas.</Typography>}
      {!feed.loading && !feed.error && !feed.items.length && <Typography sx={{ p: 3 }}>No tienes notificaciones pendientes.</Typography>}
      {feed.items.map(item => {
        const unread = !item.isRead && !feed.seenIds.has(item.id);
        return <Stack key={item.id} className={`notification-card ${unread ? 'unread' : ''}`} spacing={1}>
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
            <Typography component="h4" fontWeight={unread ? 700 : 500} sx={{ overflowWrap: 'anywhere' }}>{item.title}</Typography>
            <Chip size="small" label={unread ? 'Sin leer' : 'Leído'} color={unread ? 'error' : 'default'} />
          </Stack>
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{item.subtitle}</Typography>
          <Typography variant="caption" color="text.secondary">{item.detail}</Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {unread && <Button size="small" onClick={() => feed.markSeen([item])}>Marcar como leído</Button>}
            {item.targetView && <Button size="small" disabled={item.requiredPermission && !hasPermission(user, item.requiredPermission)} onClick={() => { feed.markSeen([item]); onClose(); onNavigate?.(item.targetView, item.classId); }}>{item.actionLabel}</Button>}
          </Stack>
        </Stack>;
      })}
    </div>
    <div className="notifications-footer"><Button onClick={() => feed.markSeen()} disabled={!feed.unreadCount}>Marcar visibles como leídos</Button></div>
  </div>;
}
export default NotificationsModal;
