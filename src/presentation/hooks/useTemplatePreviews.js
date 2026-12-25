import { useApplicationServices } from '../contexts/ApplicationContext.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useEffect, useMemo, useState } from 'react';
import { MESSAGE_TYPES } from '../../domain/model/communications.js';
import { APPROVED_PREVIEWS_KEY, PREVIEW_CHANGED_EVENT } from '../../domain/model/templatePreviews.js';

const DEFAULT_PREVIEWS = () =>
  Object.fromEntries(MESSAGE_TYPES.map(type => [type.id, type.original]));

function normalizeSegment(value) {
  return String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9._@-]/g, '_');
}

export function buildTemplateScope(user) {
  if (!user) return null;
  const userId = user.id || user.userId || user.sub || '';
  const email = user.email || '';
  if (!userId && !email) return null;
  return {
    userId,
    email,
    organizationId: user.organizationId || user.companyId || user.empresaId || '',
    branchId: user.branchId || user.sedeId || '',
  };
}

export function getExpectedPreviewsStorageKey(scope) {
  if (!scope) return null;
  const user = normalizeSegment(scope.userId || scope.email || 'anon');
  const org = normalizeSegment(scope.organizationId || 'global');
  const branch = normalizeSegment(scope.branchId || 'all');
  return `${APPROVED_PREVIEWS_KEY}::u:${user}::org:${org}::br:${branch}`;
}

export function useTemplatePreviews() {
  const { readApprovedTemplatePreviews } = useApplicationServices().templates;
  const { user } = useAuth();
  const scope = useMemo(() => buildTemplateScope(user), [user]);
  const expectedKey = useMemo(() => getExpectedPreviewsStorageKey(scope), [scope]);

  const [approved, setApproved] = useState(DEFAULT_PREVIEWS);

  useEffect(() => {
    if (!scope || !expectedKey) {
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
      if (event?.type === 'storage' && event.key !== null && event.key !== expectedKey) {
        return;
      }
      setApproved(read());
    };
    window.addEventListener('storage', refresh);
    window.addEventListener(PREVIEW_CHANGED_EVENT, refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener(PREVIEW_CHANGED_EVENT, refresh);
    };
  }, [expectedKey, readApprovedTemplatePreviews]);

  return approved;
}
