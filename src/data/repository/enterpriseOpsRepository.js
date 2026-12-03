import { assertRepository } from '../../domain/repository/contract.js';
import { ENTERPRISE_OPS_OPERATIONS } from '../../domain/repository/enterpriseOpsRepository.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createEnterpriseOpsRepository(remote) {
  assertRepository(remote, ENTERPRISE_OPS_OPERATIONS, 'enterpriseOps');
  return Object.freeze(Object.fromEntries(ENTERPRISE_OPS_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])));
}
