import { assertRepository } from '../repository/contract.js';
import { MEMBERSHIP_OPERATIONS } from '../repository/membershipRepository.js';


/** Application actions depend only on the membership port, never on HTTP or React. */
export function createMembershipUseCases(repository) {
  assertRepository(repository, MEMBERSHIP_OPERATIONS, 'membership');

  return Object.freeze({
    getPaymentMethods: (...args) => repository.getPaymentMethods(...args),
    getMembershipHistory: (...args) => repository.getMembershipHistory(...args),
    quoteMembership: (...args) => repository.quoteMembership(...args),
    createMembershipPaymentLink: (...args) => repository.createMembershipPaymentLink(...args),
    getMembershipPaymentLink: (...args) => repository.getMembershipPaymentLink(...args),
    getMembershipPaymentConfig: (...args) => repository.getMembershipPaymentConfig(...args),
    sellMembership: (...args) => repository.sellMembership(...args),
  });
}
