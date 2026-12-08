import { assertRepository } from '../repository/contract.js';
import { ORDER_FINANCE_OPERATIONS } from '../repository/orderFinanceRepository.js';
import { financialReportQuery, restoreRefundCommand } from '../model/orderFinance.js';
import { cashScope, cashCents, isCashId } from '../model/cashRegister.js';
export function createOrderFinanceUseCases(repository) {
  assertRepository(repository, ORDER_FINANCE_OPERATIONS, 'orderFinance');
  const id = value => { if (!isCashId(value)) throw new Error('Selecciona un pedido del listado.'); return value; };
  return Object.freeze({
    refundDetail: (order, scope, token, signal) => repository.refundDetail(id(order), cashScope(scope), token, signal),
    refundCandidates: (order, amount, scope, token, signal) => repository.refundCandidates(id(order), cashCents(amount, false) / 100, cashScope(scope), token, signal),
    recordRefund: async (command, scope, token) => {
      const value = restoreRefundCommand(command, scope), result = await repository.recordRefund(value, token);
      if (result?.requestId !== value.requestId || result.orderId !== value.orderId || result.receiptId !== value.receiptId || !isCashId(result.refundId)
          || result.revision !== value.expectedRevision + 1 || cashCents(result.amountPen, false) !== cashCents(value.amountPen, false)) {
        throw Object.assign(new Error('No se confirmó la devolución. Recupera el mismo intento antes de registrar otro egreso.'), { uncertain: true });
      }
      return result;
    },
    report: (scope, query, token, signal) => repository.report(cashScope(scope), financialReportQuery(query), token, signal),
    exportReport: (scope, query, token, signal) => repository.exportReport(cashScope(scope), financialReportQuery(query), token, signal),
  });
}
