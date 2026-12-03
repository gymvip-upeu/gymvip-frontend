import { assertRepository } from '../repository/contract.js';
import { SUPPLEMENT_ORDER_OPERATIONS } from '../repository/supplementOrderRepository.js';


/** Application actions depend only on the supplementOrder port, never on HTTP or React. */
export function createSupplementOrderUseCases(repository) {
  assertRepository(repository, SUPPLEMENT_ORDER_OPERATIONS, 'supplementOrder');

  return Object.freeze({
    listAdminOrdersApi: (...args) => repository.listAdminOrdersApi(...args),
    getAdminOrderApi: (...args) => repository.getAdminOrderApi(...args),
    getAdminOrderPaymentLinkApi: (...args) => repository.getAdminOrderPaymentLinkApi(...args),
    approveOrderPaymentApi: (...args) => repository.approveOrderPaymentApi(...args),
    rejectOrderPaymentApi: (...args) => repository.rejectOrderPaymentApi(...args),
    markOrderReadyForPickupApi: (...args) => repository.markOrderReadyForPickupApi(...args),
    inspectPickupTokenApi: (...args) => repository.inspectPickupTokenApi(...args),
    deliverOrderByTokenApi: (...args) => repository.deliverOrderByTokenApi(...args),
    cleanupExpiredReservationsApi: (...args) => repository.cleanupExpiredReservationsApi(...args),
  });
}
