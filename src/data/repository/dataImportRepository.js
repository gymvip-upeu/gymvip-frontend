import { assertRepository } from '../../domain/repository/contract.js';
import { DATA_IMPORT_OPERATIONS } from '../../domain/repository/dataImportRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createDataImportRepository(remote) {
  assertRepository(remote, DATA_IMPORT_OPERATIONS, 'dataImport');
  return Object.freeze(Object.fromEntries(DATA_IMPORT_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
