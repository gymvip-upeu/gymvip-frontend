import { assertRepository } from '../repository/contract.js';
import { SUPPLEMENT_STOCK_OPERATIONS } from '../repository/supplementStockRepository.js';


/** Application actions depend only on the supplementStock port, never on HTTP or React. */
export function createSupplementStockUseCases(repository) {
  assertRepository(repository, SUPPLEMENT_STOCK_OPERATIONS, 'supplementStock');

  return Object.freeze({
    getSupplementStockApi: (...args) => repository.getSupplementStockApi(...args),
    recordStockMovementApi: (...args) => repository.recordStockMovementApi(...args),
    getStockMovementsApi: (...args) => repository.getStockMovementsApi(...args),
    getStockAlertsApi: (...args) => repository.getStockAlertsApi(...args),
    listBranchSupplementStockApi: (...args) => repository.listBranchSupplementStockApi(...args),
    receiveSupplementStockApi: (...args) => repository.receiveSupplementStockApi(...args),
  });
}
