import { assertRepository } from '../repository/contract.js';
import { MEMBER_OPERATIONS } from '../repository/memberRepository.js';


/** Application actions depend only on the member port, never on HTTP or React. */
export function createMemberUseCases(repository) {
  assertRepository(repository, MEMBER_OPERATIONS, 'member');

  return Object.freeze({
    memberOverview: (...args) => repository.memberOverview(...args),
    memberWorkspace: (...args) => repository.memberWorkspace(...args),
    registerMember: (...args) => repository.registerMember(...args),
    provisionMember: (...args) => repository.provisionMember(...args),
    setMemberStatus: (...args) => repository.setMemberStatus(...args),
    getMemberAttendance: (...args) => repository.getMemberAttendance(...args),
    checkInMember: (...args) => repository.checkInMember(...args),
    cancelMemberPeriod: (...args) => repository.cancelMemberPeriod(...args),
    appSession: (...args) => repository.appSession(...args),
    appProfile: (...args) => repository.appProfile(...args),
    changeMemberPassword: (...args) => repository.changeMemberPassword(...args),
  });
}
