import { isCashId } from '../../domain/model/cashRegister.js';
import { LOYALTY_POLICY, loyaltyProgress } from '../../domain/model/loyalty.js';
const invalid = () => { throw new Error('La respuesta de fidelización no pudo interpretarse. Consulta nuevamente antes de ajustar puntos.'); };
export function mapLoyaltySummary(value, scope, client) {
  if (value?.clientId !== client || value.organizationId !== scope.organizationId || value.branchId !== scope.branchId || value.policyVersion !== LOYALTY_POLICY || typeof value.enrolled !== 'boolean' || typeof value.canManage !== 'boolean'
      || typeof value.memberName !== 'string' || typeof value.branchName !== 'string' || value.memberCode !== null && typeof value.memberCode !== 'string'
      || !['pointsBalance', 'lifetimePoints', 'revision'].every(key => Number.isInteger(value[key]) && value[key] >= 0 && value[key] <= 2147483647) || value.pointsBalance > value.lifetimePoints
      || !['BRONCE', 'ORO', 'BLACK_VIP'].includes(value.tierLevel) || !Number.isFinite(Date.parse(value.generatedAt)) || !Array.isArray(value.history) || value.history.length > 30 || typeof value.hasMore !== 'boolean') return invalid();
  for (const row of value.history) if (!row || !/^PTO-[A-F0-9]{8}$/.test(row.code) || !Number.isInteger(row.delta) || typeof row.reason !== 'string' || !Number.isFinite(Date.parse(row.recordedAt))) return invalid();
  if (value.progress != null) { const expected = loyaltyProgress(value.lifetimePoints, value.tierLevel); if (Object.entries(expected).some(([key, field]) => value.progress[key] !== field)) return invalid(); }
  return { ...value, history: value.history.map(row => ({ ...row })) };
}
export function mapLoyaltyCandidates(value) { if (!Array.isArray(value) || value.length > 20 || value.some(row => !isCashId(row?.id) || typeof row.name !== 'string' || row.code !== null && typeof row.code !== 'string')) return invalid(); return value.map(row => ({ ...row })); }
