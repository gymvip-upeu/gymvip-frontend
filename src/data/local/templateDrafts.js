import { MESSAGE_TYPES, validateTemplate } from '../../domain/model/communications.js';

export const DRAFT_KEY = 'gymvip.whatsapp-template-drafts.v1';

function normalizeSegment(value) {
  return String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9._@-]/g, '_');
}

export function getTemplateDraftsKey(scope) {
  if (!scope || (!scope.userId && !scope.email && !scope.organizationId && !scope.branchId)) {
    return DRAFT_KEY;
  }
  const user = normalizeSegment(scope.userId || scope.email || 'anon');
  const org = normalizeSegment(scope.organizationId || 'global');
  const branch = normalizeSegment(scope.branchId || 'all');
  return `${DRAFT_KEY}::u:${user}::org:${org}::br:${branch}`;
}

export function readTemplateDrafts(scope) {
  const parsed = JSON.parse(localStorage.getItem(getTemplateDraftsKey(scope)) ?? '{}');
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Borradores no disponibles.');
  return Object.fromEntries(MESSAGE_TYPES.filter(type => (
    typeof parsed[type.id] === 'string' && !validateTemplate(type, parsed[type.id])
  )).map(type => [type.id, parsed[type.id]]));
}

export function saveTemplateDraft(type, text, scope) {
  const key = getTemplateDraftsKey(scope);
  const drafts = { ...readTemplateDrafts(scope), [type.id]: text.trim() };
  localStorage.setItem(key, JSON.stringify(drafts));
  return drafts;
}
