import { isCashId } from '../../domain/model/cashRegister.js';
const fail = () => { throw new Error('Los indicadores recibidos no son coherentes. Reintenta antes de tomar decisiones.'); };
const count = value => Number.isSafeInteger(value) && value >= 0;
const cents = value => {
  if (!/^-?\d+(\.\d{1,2})?$/.test(String(value))) return NaN;
  const result = Math.round(Number(value) * 100);
  return Number.isSafeInteger(result) ? result : NaN;
};
export function mapOperationsAnalytics(value, scope, query) {
  if (value?.from !== query.from || value.until !== query.until || value.timeZone !== 'America/Lima'
      || value.attendanceBasis !== 'CURRENT_MEMBER_BRANCH' || value.financeBasis !== 'SANDBOX_PAYMENT_AND_REFUND_REGISTRATION_DATE'
      || value.fiscalIssuance !== 'NOT_AVAILABLE' || value.bankSettlement !== 'NOT_VERIFIED' || !Number.isFinite(Date.parse(value.generatedAt))
      || !Array.isArray(value.branches) || !Array.isArray(value.heatmap) || value.heatmap.length > 168) return fail();
  const ids = new Set();
  for (const row of value.branches) {
    if (!isCashId(row?.id) || ids.has(row.id) || scope.branchId && row.id !== scope.branchId || typeof row.name !== 'string'
        || !['activeMembers', 'attendance', 'uniqueVisitors', 'expiringMembers', 'withoutAttendance14Days'].every(key => count(row[key]))
        || row.uniqueVisitors > row.attendance || row.expiringMembers > row.activeMembers || row.withoutAttendance14Days > row.activeMembers
        || row.quarantinedUnits !== null && !count(row.quarantinedUnits)) return fail();
    ids.add(row.id);
    if (row.finance !== null) {
      if (!row.finance || typeof row.finance !== 'object') return fail();
      const data = row.finance, gross = cents(data.grossPen), returned = cents(data.returnedPen), balance = cents(data.balancePen);
      if (!Number.isSafeInteger(gross) || !Number.isSafeInteger(returned) || gross < 0 || returned < 0 || gross - returned !== balance
          || !['reviewedPayments', 'unregisteredOrders', 'openCashRegisters', 'cashClosuresWithVariance'].every(key => count(data[key]))) return fail();
    }
  }
  const cells = new Set();
  for (const row of value.heatmap) {
    if (!row || typeof row !== 'object') return fail();
    const id = row.weekday + ':' + row.hour;
    if (!count(row?.visits) || !Number.isInteger(row.weekday) || row.weekday < 1 || row.weekday > 7 || !Number.isInteger(row.hour) || row.hour < 0 || row.hour > 23 || cells.has(id)) return fail();
    cells.add(id);
  }
  if (value.branches.reduce((total, row) => total + row.attendance, 0) !== value.heatmap.reduce((total, row) => total + row.visits, 0)) return fail();
  return { ...value, branches: value.branches.map(row => ({ ...row, finance: row.finance && { ...row.finance } })), heatmap: value.heatmap.map(row => ({ ...row })) };
}
