import { assertRepository } from '../../domain/repository/contract.js';
import { CLIENT_IMPORT_OPERATIONS } from '../../domain/repository/clientImportRepository.js';
export function createClientImportRepository(adapter) {
 assertRepository(adapter, CLIENT_IMPORT_OPERATIONS, 'clientImport');
 return Object.freeze(Object.fromEntries(CLIENT_IMPORT_OPERATIONS.map(name => [name, (...args) => adapter[name](...args)])));
}
