import { assertRepository } from '../../domain/repository/contract.js';
import { COMMS_OPERATIONS } from '../../domain/repository/commsRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createCommsRepository(remote) {
  assertRepository(remote, COMMS_OPERATIONS, 'comms');
  return Object.freeze(Object.fromEntries(COMMS_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
