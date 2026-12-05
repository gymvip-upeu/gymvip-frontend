import { assertRepository } from '../../domain/repository/contract.js';
import { OPERATIONAL_OPERATIONS } from '../../domain/repository/operationalRepository.js';
export function createOperationalRepository(adapter) {
 assertRepository(adapter, OPERATIONAL_OPERATIONS, 'operational');
 return Object.freeze(Object.fromEntries(OPERATIONAL_OPERATIONS.map(name => [name, (...args) => adapter[name](...args)])));
}
