import { assertRepository } from '../../domain/repository/contract.js';
import { SESSION_OPERATIONS } from '../../domain/repository/sessionRepository.js';
export function createSessionRepository(adapter) {
 assertRepository(adapter, SESSION_OPERATIONS, 'session');
 return Object.freeze(Object.fromEntries(SESSION_OPERATIONS.map(name => [name, (...args) => adapter[name](...args)])));
}
