import { useApplicationServices } from '../contexts/ApplicationContext.jsx';
import { useEffect, useState } from 'react';
import { MESSAGE_TYPES } from '../../domain/model/communications.js';
import { APPROVED_PREVIEWS_KEY } from '../../domain/model/templatePreviews.js';
import { PREVIEW_CHANGED_EVENT } from '../../domain/model/templatePreviews.js';

export function useTemplatePreviews() {
  const { readApprovedTemplatePreviews } = useApplicationServices().templates;

  const read = () => {
    try { return readApprovedTemplatePreviews(); }
    catch { return Object.fromEntries(MESSAGE_TYPES.map(type => [type.id, type.original])); }
  };
  const [approved, setApproved] = useState(read);
  useEffect(() => {
    const refresh = event => { if (!event.key || event.key === APPROVED_PREVIEWS_KEY) setApproved(read()); };
    window.addEventListener('storage', refresh);
    window.addEventListener(PREVIEW_CHANGED_EVENT, refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener(PREVIEW_CHANGED_EVENT, refresh);
    };
  }, []);
  return approved;
}
