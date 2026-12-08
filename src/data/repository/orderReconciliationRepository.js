import { mapReconciliationPage, mapReconciliationDetail, mapReconciliationCandidates } from '../mapper/orderReconciliationMapper.js';
export function createOrderReconciliationRepository(remote) {
  return Object.freeze({
    list: async (scope, query, token, signal) => mapReconciliationPage(await remote.list(scope, query, token, signal), query),
    detail: async (order, scope, token, signal) => mapReconciliationDetail(await remote.detail(order, scope, token, signal), order),
    candidates: async (...args) => mapReconciliationCandidates(await remote.candidates(...args)),
    link: (...args) => remote.link(...args),
  });
}
