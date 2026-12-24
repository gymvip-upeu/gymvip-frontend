import { readTemplateDrafts } from './templateDrafts.js';
import { MESSAGE_TYPES, validateTemplate } from '../../domain/model/communications.js';

export const APPROVED_PREVIEWS_KEY = 'gymvip.approved-template-previews.v1';
export const PREVIEW_CHANGED_EVENT = 'gymvip-template-preview-changed';

function normalizeSegment(value) {
  return String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9._@-]/g, '_');
}

export function getApprovedPreviewsKey(scope) {
  if (!scope || (!scope.userId && !scope.email && !scope.organizationId && !scope.branchId)) {
    return APPROVED_PREVIEWS_KEY;
  }
  const user = normalizeSegment(scope.userId || scope.email || 'anon');
  const org = normalizeSegment(scope.organizationId || 'global');
  const branch = normalizeSegment(scope.branchId || 'all');
  return `${APPROVED_PREVIEWS_KEY}::u:${user}::org:${org}::br:${branch}`;
}

export function readApprovedTemplatePreviews(scope) {
  const stored = JSON.parse(localStorage.getItem(getApprovedPreviewsKey(scope)) ?? '{}');
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) throw new Error('No se pudieron consultar las plantillas aprobadas.');
  return Object.fromEntries(MESSAGE_TYPES.map(type => [type.id,
    typeof stored[type.id] === 'string' && !validateTemplate(type, stored[type.id]) ? stored[type.id] : type.original]));
}

export function approveTemplatePreview(type, scope) {
  const text = readTemplateDrafts(scope)[type.id];
  if (typeof text !== 'string' || validateTemplate(type, text)) throw new Error('Guarda un borrador válido antes de aprobarlo.');
  const approved = { ...readApprovedTemplatePreviews(scope), [type.id]: text };
  localStorage.setItem(getApprovedPreviewsKey(scope), JSON.stringify(approved));
  window.dispatchEvent(new Event(PREVIEW_CHANGED_EVENT));
  return approved;
}
