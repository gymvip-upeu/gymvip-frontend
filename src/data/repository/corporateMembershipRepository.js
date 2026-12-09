import { assertRepository } from '../../domain/repository/contract.js';
import { CORPORATE_MEMBERSHIP_OPERATIONS } from '../../domain/repository/corporateMembershipRepository.js';
import { readCorporateSummary } from '../../domain/model/corporateMembership.js';
export function createCorporateMembershipRepository(remote) {
  assertRepository(remote, CORPORATE_MEMBERSHIP_OPERATIONS, 'corporateMembership');
  return Object.freeze(Object.fromEntries(CORPORATE_MEMBERSHIP_OPERATIONS.map(name => [name, async (...args) => {
    try { return readCorporateSummary(await remote[name](...args), args[0], args[1], args[2]); }
    catch (failure) {
      if (failure.name === 'AbortError' || failure.status) throw failure;
      if (name !== 'read') failure.uncertain = true;
      throw failure;
    }
  }])));
}
