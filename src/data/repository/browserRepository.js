import { assertRepository } from '../../domain/repository/contract.js';
import { BROWSER_OPERATIONS } from '../../domain/repository/browserRepository.js';
export function createBrowserRepository(adapter) {
 assertRepository(adapter, BROWSER_OPERATIONS, 'browser');
 return Object.freeze(Object.fromEntries(BROWSER_OPERATIONS.map(name => [name, (...args) => adapter[name](...args)])));
}
