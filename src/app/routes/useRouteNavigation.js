import { useCallback, useEffect, useMemo, useState } from 'react';
import { VIEW_PATH_MAP, resolveViewFromPath } from './routeConfig.js';
import { resolveRouteDecision } from '../../domain/policy/routePolicies.js';

const readLocation = () => ({ pathname: window.location.pathname, search: window.location.search });

export function resolveNavigationDecision(user, modulePlan, pathname) {
  const requested = resolveRouteDecision(user, resolveViewFromPath(pathname), pathname);
  if (requested.blocked || !requested.allowed) return { view: requested.view, replace: !requested.blocked };

  const path = pathname.toLowerCase().replace(/\/$/, '') || '/';
  if (path !== '/' && path !== '/home' && path !== '/login' && (path !== '/inicio' || modulePlan.entryView !== 'modules')) {
    return { view: requested.view, replace: false };
  }
  const target = modulePlan.entryView ?? (modulePlan.autoEnter
    ? modulePlan.singleModule?.targetView : modulePlan.modules.length > 1 ? 'modules' : 'home');
  return { view: resolveRouteDecision(user, target || 'home').view, replace: true };
}

export default function useRouteNavigation(user, modulePlan) {
  const [location, setLocation] = useState(readLocation);
  const decision = useMemo(() => resolveNavigationDecision(user, modulePlan, location.pathname), [user, modulePlan, location.pathname]);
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
    if (decision.replace) commit(decision.view, null, true);
  }, [decision, commit]);

  const navigate = useCallback((view, classId) => {
    const canonicalView = resolveViewFromPath(VIEW_PATH_MAP[view] || VIEW_PATH_MAP.notFound);
    const next = resolveRouteDecision(user, canonicalView);
    if (!next.blocked) commit(next.view, next.allowed ? classId : null);
  }, [user, commit]);

  return { currentView: decision.view, navigate,
    reservationClassId: new URLSearchParams(location.search).get('clase') };
}
