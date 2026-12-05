import { assertRepository } from '../../domain/repository/contract.js';
import { PLAN_OPERATIONS } from '../../domain/repository/planRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createPlanRepository(remote) {
  assertRepository(remote, PLAN_OPERATIONS, 'plan');
  return Object.freeze(Object.fromEntries(PLAN_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
