import { useApplicationServices } from '../contexts/ApplicationContext.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useEffect, useMemo, useState } from 'react';
import { MESSAGE_TYPES } from '../../domain/model/communications.js';
import { APPROVED_PREVIEWS_KEY, PREVIEW_CHANGED_EVENT } from '../../domain/model/templatePreviews.js';

const DEFAULT_PREVIEWS = () =>
  Object.fromEntries(MESSAGE_TYPES.map(type => [type.id, type.original]));

export function buildTemplateScope(user) {
  if (!user) return null;
  const userId = user.id || user.userId || user.sub || '';
  const email = user.email || '';
  if (!userId && !email) return null;
  return {
    userId,
    email,
    organizationId: user.organizationId || user.companyId || '',
    branchId: user.branchId || user.sedeId || '',
  };
}

export function useTemplatePreviews() {
  const { readApprovedTemplatePreviews } = useApplicationServices().templates;
  const { user } = useAuth();
  const scope = useMemo(() => buildTemplateScope(user), [user]);
  const scopeKey = scope ? `${scope.userId}:${scope.email}:${scope.organizationId}:${scope.branchId}` : '';

  const [approved, setApproved] = useState(DEFAULT_PREVIEWS);

  useEffect(() => {
    if (!scope) {
      setApproved(DEFAULT_PREVIEWS());
      return undefined;
    }
    const read = () => {
      try {
        return readApprovedTemplatePreviews(scope);
      } catch {
        return DEFAULT_PREVIEWS();
      }
    };
    setApproved(read());
    const refresh = event => {
      if (!event?.key || String(event.key).startsWith(APPROVED_PREVIEWS_KEY)) {
        setApproved(read());
      }
    };
    window.addEventListener('storage', refresh);
    window.addEventListener(PREVIEW_CHANGED_EVENT, refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener(PREVIEW_CHANGED_EVENT, refresh);
    };
  }, [scopeKey, readApprovedTemplatePreviews]);

  return approved;
}
