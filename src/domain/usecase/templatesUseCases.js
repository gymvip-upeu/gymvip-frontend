import { assertRepository } from '../repository/contract.js';
import { TEMPLATES_OPERATIONS } from '../repository/templatesRepository.js';
export function createTemplatesUseCases(repository) {
  assertRepository(repository, TEMPLATES_OPERATIONS, 'templates');

  return Object.freeze({
    readTemplateDrafts: (...args) => repository.readTemplateDrafts(...args),
    saveTemplateDraft: (...args) => repository.saveTemplateDraft(...args),
    readApprovedTemplatePreviews: (...args) => repository.readApprovedTemplatePreviews(...args),
    approveTemplatePreview: (...args) => repository.approveTemplatePreview(...args),
  });
}
