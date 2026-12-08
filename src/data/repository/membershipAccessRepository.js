import { assertRepository } from '../../domain/repository/contract.js';
import { MEMBERSHIP_ACCESS_OPERATIONS } from '../../domain/repository/membershipAccessRepository.js';
import { membershipAccessFromDto, familyCandidatesFromDto } from '../mapper/membershipAccessMapper.js';
export function createMembershipAccessRepository(remote) {
  assertRepository(remote, MEMBERSHIP_ACCESS_OPERATIONS, 'membershipAccess');
  const operations = Object.fromEntries(MEMBERSHIP_ACCESS_OPERATIONS.filter(name => name !== 'candidates').map(name => [name,
    async (...args) => membershipAccessFromDto(await remote[name](...args), args[0])]));
  return Object.freeze({ ...operations, candidates: async (...args) => familyCandidatesFromDto(await remote.candidates(...args)) });
}
