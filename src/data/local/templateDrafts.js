import { MESSAGE_TYPES, validateTemplate } from '../../domain/model/communications.js';
const DRAFT_KEY = 'gymvip.whatsapp-template-drafts.v1';
export function readTemplateDrafts() {
  const parsed = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? '{}');
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Borradores no disponibles.');
  return Object.fromEntries(MESSAGE_TYPES.filter(type => (
    typeof parsed[type.id] === 'string' && !validateTemplate(type, parsed[type.id])
  )).map(type => [type.id, parsed[type.id]]));
}
export function saveTemplateDraft(type, text) {
  const drafts = { ...readTemplateDrafts(), [type.id]: text.trim() };
  localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts));
  return drafts;
}