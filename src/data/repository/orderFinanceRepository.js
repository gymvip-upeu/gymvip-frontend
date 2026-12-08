import { mapRefundDetail, mapFinancialReport } from '../mapper/orderFinanceMapper.js';
import { mapReconciliationCandidates } from '../mapper/orderReconciliationMapper.js';
export function createOrderFinanceRepository(remote) {
  return Object.freeze({
    refundDetail: async (order, scope, token, signal) => mapRefundDetail(await remote.refundDetail(order, scope, token, signal), order),
    refundCandidates: async (...args) => mapReconciliationCandidates(await remote.refundCandidates(...args)),
    recordRefund: (...args) => remote.recordRefund(...args),
    report: async (scope, query, token, signal) => mapFinancialReport(await remote.report(scope, query, token, signal), query),
    exportReport: (...args) => remote.exportReport(...args),
  });
}
