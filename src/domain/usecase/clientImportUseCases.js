import { assertRepository } from '../repository/contract.js';
import { CLIENT_IMPORT_OPERATIONS } from '../repository/clientImportRepository.js';
export function createClientImportUseCases(repository) {
  assertRepository(repository, CLIENT_IMPORT_OPERATIONS, 'clientImport');

  return Object.freeze({
    downloadClientTemplate: (...args) => repository.downloadClientTemplate(...args),
    previewClientImport: (...args) => repository.previewClientImport(...args),
    confirmClientImport: (...args) => repository.confirmClientImport(...args),
  });
}
