import { useCallback, useEffect, useMemo, useState } from 'react';
import { VIEW_PATH_MAP, resolveViewFromPath } from './routeConfig.js';
import { resolveRouteDecision } from '../../domain/policy/routePolicies.js';

const readLocation = () => ({ pathname: window.location.pathname, search: window.location.search });

export default function useRouteNavigation(user, modulePlan) {
  const [location, setLocation] = useState(readLocation);
  const requestedView = resolveViewFromPath(location.pathname);
  const decision = useMemo(() => resolveRouteDecision(user, requestedView, location.pathname), [user, requestedView, location.pathname]);
  const commit = useCallback((view, classId, replace = false) => {
    const path = (VIEW_PATH_MAP[view] || VIEW_PATH_MAP.notFound)
      + (view === 'classes' && classId ? '?' + new URLSearchParams({ clase: classId }) : '');
    if (window.location.pathname + window.location.search !== path) {
      window.history[replace ? 'replaceState' : 'pushState']({ view }, '', path);
    }
    setLocation(readLocation());
  }, []);

  // The listener only synchronizes location. Authorization is derived from the
  // current user during render, so old listeners cannot retain revoked grants.
  useEffect(() => {
    const sync = () => setLocation(readLocation());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  useEffect(() => {
    if (decision.blocked) return;
    if (!decision.allowed) { commit(decision.view, null, true); return; }
    const path = location.pathname.toLowerCase().replace(/\/$/, '') || '/';
    if (path === '/' || path === '/home' || path === '/inicio' && modulePlan.entryView === 'modules') {
      const target = modulePlan.entryView || (modulePlan.autoEnter ? modulePlan.singleModule?.targetView : modulePlan.modules.length > 1 ? 'modules' : 'home');
      const initial = resolveRouteDecision(user, target || 'home');
      commit(initial.view, null, true);
    }
  }, [decision, location.pathname, modulePlan, user, commit]);

  const navigate = useCallback((view, classId) => {
    const canonicalView = resolveViewFromPath(VIEW_PATH_MAP[view] || VIEW_PATH_MAP.notFound);
    const next = resolveRouteDecision(user, canonicalView);
    if (!next.blocked) commit(next.view, next.allowed ? classId : null);
  }, [user, commit]);

  return { currentView: decision.view, navigate,
    reservationClassId: new URLSearchParams(location.search).get('clase') };
}
