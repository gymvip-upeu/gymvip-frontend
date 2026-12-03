import { assertRepository } from '../repository/contract.js';
import { FACILITY_OPERATIONS } from '../repository/facilityRepository.js';


/** Application actions depend only on the facility port, never on HTTP or React. */
export function createFacilityUseCases(repository) {
  assertRepository(repository, FACILITY_OPERATIONS, 'facility');

  return Object.freeze({
    getFacilitiesApi: (...args) => repository.getFacilitiesApi(...args),
    getFacilitiesArchiveApi: (...args) => repository.getFacilitiesArchiveApi(...args),
    restoreFacilityApi: (...args) => repository.restoreFacilityApi(...args),
    createFacilityApi: (...args) => repository.createFacilityApi(...args),
    updateFacilityApi: (...args) => repository.updateFacilityApi(...args),
    updateFacilityStatusApi: (...args) => repository.updateFacilityStatusApi(...args),
    getChannelStatusApi: (...args) => repository.getChannelStatusApi(...args),
  });
}
