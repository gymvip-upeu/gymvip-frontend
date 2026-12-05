import { assertRepository } from '../../domain/repository/contract.js';
import { TEMPLATES_OPERATIONS } from '../../domain/repository/templatesRepository.js';
export function createTemplatesRepository(adapter) {
 assertRepository(adapter, TEMPLATES_OPERATIONS, 'templates');
 return Object.freeze(Object.fromEntries(TEMPLATES_OPERATIONS.map(name => [name, (...args) => adapter[name](...args)])));
}
