// One disposable polling session per authenticated account and selected scope.
export function createBellSession({ load, seen = new Set(), persistSeen = () => {}, onChange = () => {}, onNew = () => {}, schedule = (fn, ms) => setTimeout(fn, ms), cancel = id => clearTimeout(id), interval = 45000 }) {
  let stopped = false; let pending = null; let timer; let items = [];
  let loading = false; let error = ''; let requiresCompany = false;
  let inboxUnreadCount = null;
  const baselineSources = new Set(); const knownIds = new Set(); const seenIds = new Set(seen);
  const snapshot = () => {
    const unread = items.filter(item => !item.isRead && !seenIds.has(item.id));
    const visibleInbox = unread.filter(item => item.source === 'inbox').length;
    return { items, loading, error, requiresCompany, seenIds: new Set(seenIds), extraInboxUnreadCount: inboxUnreadCount === null ? 0 : Math.max(0, inboxUnreadCount - visibleInbox), unreadCount: inboxUnreadCount === null ? unread.length : inboxUnreadCount + unread.filter(item => item.source !== 'inbox').length };
  };
  const emit = () => { if (!stopped) onChange(snapshot()); };
  const refresh = () => {
    if (stopped) return Promise.resolve();
    if (pending) return pending;
    cancel(timer); loading = true; emit();
    pending = (async () => {
      try {
        const result = await load();
        if (stopped) return;
        const failures = new Set(result.failedSources || []);
        const successful = result.succeededSources || [...new Set(result.items.map(item => item.source))];
        const incoming = [...new Map(result.items.map(item => [item.id, item])).values()];
        const fresh = incoming.filter(item => !item.isRead && baselineSources.has(item.source) && !knownIds.has(item.id) && !seenIds.has(item.id));
        for (const item of incoming) knownIds.add(item.id);
        for (const source of successful) baselineSources.add(source);
        items = [...new Map([...incoming, ...items.filter(item => failures.has(item.source))].map(item => [item.id, item])).values()];
        if (!failures.has('inbox') && Number.isSafeInteger(result.inboxUnreadCount)) {
          const staleReadItems = incoming.filter(item => item.source === 'inbox' && !item.isRead && seenIds.has(item.id)).length;
          inboxUnreadCount = Math.max(0, result.inboxUnreadCount - staleReadItems);
        }
        requiresCompany = result.requiresCompanySelection;
        error = result.sourceErrors.map(item => `No se pudo cargar ${item.label.toLowerCase()}.`).join(' ');
        if (fresh.length) onNew(fresh);
      } catch {
        if (!stopped) error = 'No fue posible consultar las alertas. Intenta nuevamente.';
      } finally {
        pending = null;
        if (!stopped) { loading = false; emit(); timer = schedule(refresh, interval); }
      }
    })();
    return pending;
  };
  return {
    snapshot, refresh,
    async refreshAfterCurrent() { if (pending) await pending; return refresh(); },
    markSeen(ids = items.map(item => item.id)) {
      if (stopped) return;
      for (const id of ids) {
        const item = items.find(candidate => candidate.id === id);
        if (inboxUnreadCount !== null && item?.source === 'inbox' && !item.isRead && !seenIds.has(id)) inboxUnreadCount = Math.max(0, inboxUnreadCount - 1);
        seenIds.add(id);
      }
      persistSeen(seenIds); emit();
    },
    stop() { stopped = true; cancel(timer); items = []; },
  };
}
