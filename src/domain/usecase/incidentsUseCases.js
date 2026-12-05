import { assertRepository } from '../repository/contract.js';
import { INCIDENTS_OPERATIONS } from '../repository/incidentsRepository.js';


/** Application actions depend only on the incidents port, never on HTTP or React. */
export function createIncidentsUseCases(repository) {
  assertRepository(repository, INCIDENTS_OPERATIONS, 'incidents');

  return Object.freeze({
    listIncidentsApi: (...args) => repository.listIncidentsApi(...args),
    createIncidentApi: (...args) => repository.createIncidentApi(...args),
    closeIncidentApi: (...args) => repository.closeIncidentApi(...args),
  });
}
