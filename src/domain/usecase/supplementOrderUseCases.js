import { assertRepository } from '../repository/contract.js';
import { SUPPLEMENT_ORDER_OPERATIONS } from '../repository/supplementOrderRepository.js';

/** Freeze once before dispatch. An uncertain write must reuse this command unchanged. */
export function createSupplementPosCommand(scope, draft, requestId = globalThis.crypto.randomUUID()) {
  if (!scope?.branchId || !draft?.clientId || !requestId || !Array.isArray(draft.items) || !draft.items.length || draft.items.length > 50) {
    throw new Error('Selecciona una sede, un socio y los productos de la venta.');
  }
  const ids = new Set();
  const items = draft.items.map(item => {
    if (!item?.supplementId || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20 || ids.has(item.supplementId)) {
      throw new Error('Cada producto debe aparecer una vez, con cantidad entre 1 y 20.');
    }
    ids.add(item.supplementId);
    return Object.freeze({ supplementId: item.supplementId, quantity: item.quantity });
  });
  const customerNotes = draft.customerNotes?.trim() || null;
  if (customerNotes && customerNotes.length > 500) throw new Error('Las notas admiten hasta 500 caracteres.');
  return Object.freeze({
    scope: Object.freeze({ ...(scope.organizationId ? { organizationId: scope.organizationId } : {}), branchId: scope.branchId }),
    payload: Object.freeze({ requestId, clientId: draft.clientId, items: Object.freeze(items), customerNotes }),
  });
}

export const isUncertainPosFailure = error => !Number.isInteger(error?.status) || error.status === 408 || error.status >= 500;

export function supplementPosStorageKey(accountId, scope, apiBaseUrl) {
  if (!accountId || !scope?.organizationId || !scope?.branchId || typeof apiBaseUrl !== 'string') throw new Error('Confirma tu cuenta, empresa y sede antes de registrar la venta.');
  // Tab storage is already isolated by browser origin when the API uses relative URLs.
  return 'gymvip_pos:' + JSON.stringify([String(accountId), scope.organizationId, scope.branchId, apiBaseUrl.replace(/\/$/, '') || 'same-origin']);
}

export function restoreSupplementPosCommand(command, scope) {
  if (!command || command.scope?.organizationId !== scope.organizationId || command.scope?.branchId !== scope.branchId) {
    throw new Error('La solicitud guardada no corresponde a esta empresa y sede.');
  }
  const restored = createSupplementPosCommand(scope, command.payload, command.payload?.requestId);
  if (JSON.stringify(restored.payload) !== JSON.stringify(command.payload)) throw new Error('La solicitud guardada está incompleta. Revisa los pedidos antes de continuar.');
  return restored;
}

/** Application actions depend only on the supplementOrder port, never on HTTP or React. */
export function createSupplementOrderUseCases(repository) {
  assertRepository(repository, SUPPLEMENT_ORDER_OPERATIONS, 'supplementOrder');

  return Object.freeze({
    createPosOrderApi: (...args) => repository.createPosOrderApi(...args),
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
