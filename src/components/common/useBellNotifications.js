import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useThemePreferences } from '../../contexts/ThemeContext';
import { listCoverage } from '../../api/jorgeApi';
import { listAdminOrdersApi } from '../../api/supplementOrderApi';
import { listClassNoticesApi } from '../../api/enterpriseOpsApi';
import { listCommercialNotices } from '../../api/commercialChangesApi';
import { listInbox, getInboxUnreadCount, markInboxRead } from '../../api/inboxApi';
import { fetchBellNotificationFeed, isGlobalPlatformActor, readSeenAlertIds, writeSeenAlertIds } from '../../services/bellNotificationsService';
import { createBellSession } from '../../services/bellSession';
import { createBellAudio } from '../../services/bellAudio';

const EMPTY = { items: [], seenIds: new Set(), unreadCount: 0, loading: false, error: '', requiresCompany: false };
const adapters = { listCoverage, listAdminOrdersApi, listClassNoticesApi, listCommercialNotices, listInbox: async token => {
  const [items, unreadCount] = await Promise.all([listInbox(token), getInboxUnreadCount(token)]);
  return { items, unreadCount };
} };
export function useBellNotifications(scope = {}) {
  const { token, user } = useAuth();
  const { preferences, updatePreferences } = useThemePreferences();
  const organizationId = scope?.organizationId || (isGlobalPlatformActor(user) ? '' : user?.organizationId) || '';
  const branchId = scope?.branchId || (isGlobalPlatformActor(user) ? '' : user?.branchId) || '';
  const owner = `${user?.id || user?.email || ''}|${organizationId}|${branchId}|${(user?.roles || []).join(',')}|${Boolean(user?.mfaEnrollmentRequired || user?.firstAccessPasswordRequired || user?.directoryOnly)}|${token || ''}`;
  const activeOwner = useRef(owner); activeOwner.current = owner;
  const soundEnabled = useRef(false); soundEnabled.current = preferences.notificationSound === true;
  const session = useRef(null); const audio = useRef(null);
  const [state, setState] = useState({ owner, ...EMPTY });
  const [soundState, setSoundState] = useState({ owner, status: '' });
  useEffect(() => {
    if (!token || !user || user.mfaEnrollmentRequired || user.firstAccessPasswordRequired || user.directoryOnly) return undefined;
    const storageOwner = `${user.id || user.accountId || user.email}|${organizationId}|${branchId}`;
    const player = createBellAudio(); audio.current = player;
    const controller = createBellSession({
      load: () => fetchBellNotificationFeed({ token, user, scope: { organizationId, branchId }, adapters }),
      seen: readSeenAlertIds(storageOwner), persistSeen: ids => writeSeenAlertIds(storageOwner, ids),
      onChange: next => { if (activeOwner.current === owner) setState({ owner, ...next }); },
      onNew: () => { if (activeOwner.current === owner) player.play(soundEnabled.current); },
    });
    session.current = controller; controller.refresh();
    const refresh = () => { if (document.visibilityState === 'visible') controller.refresh(); };
    window.addEventListener('focus', refresh); document.addEventListener('visibilitychange', refresh);
    return () => { controller.stop(); player.dispose(); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); if (session.current === controller) session.current = null; if (audio.current === player) audio.current = null; };
    // The owner includes every input affecting authorization; refreshing a user object must not reset the baseline.
  }, [owner]);
  const current = state.owner === owner ? state : EMPTY;
  const activateSound = async () => {
    try {
      const permission = await audio.current?.activate();
      if (activeOwner.current !== owner) return;
      updatePreferences({ notificationSound: permission === 'granted' });
      setSoundState({ owner, status: permission === 'granted' ? 'Sonido activado para avisos nuevos en esta sesión.' : permission === 'denied' ? 'Permiso bloqueado. Habilita las notificaciones en tu navegador y vuelve a intentarlo.' : 'El navegador no permite activar el sonido de notificaciones.' });
    } catch { if (activeOwner.current === owner) setSoundState({ owner, status: 'No se pudo activar el sonido. Intenta nuevamente.' }); }
  };
  return {
    ...current,
    refresh: () => session.current?.refresh(),
    soundStatus: soundState.owner === owner ? soundState.status : '',
    activateSound,
    async toggleSound() {
      if (soundEnabled.current) { updatePreferences({ notificationSound: false }); setSoundState({ owner, status: 'Sonido desactivado.' }); return; }
      await activateSound();
    },
    async markSeen(items = current.items) {
      const captured = session.current;
      const results = await Promise.allSettled(items.filter(item => !item.isRead && !current.seenIds.has(item.id)).map(async item => {
        if (item.inboxId) await markInboxRead(item.inboxId, token);
        return item.id;
      }));
      if (activeOwner.current !== owner || session.current !== captured) return;
      captured?.markSeen(results.filter(result => result.status === 'fulfilled').map(result => result.value));
      captured?.refreshAfterCurrent();
      if (results.some(result => result.status === 'rejected')) setState(prev => ({ ...prev, error: 'Algunos avisos no se pudieron marcar como leídos. Intenta nuevamente.' }));
    },
  };
}
