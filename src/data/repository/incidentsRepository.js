import { assertRepository } from '../../domain/repository/contract.js';
import { INCIDENTS_OPERATIONS } from '../../domain/repository/incidentsRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createIncidentsRepository(remote) {
  assertRepository(remote, INCIDENTS_OPERATIONS, 'incidents');
  return Object.freeze(Object.fromEntries(INCIDENTS_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
