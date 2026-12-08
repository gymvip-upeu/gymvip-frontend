import { cashScope, cashPendingKey, isCashId } from './cashRegister.js';
import { hasControlCharacters } from './inputText.js';
export const LOYALTY_POLICY = 'LOYALTY_V1';
export function loyaltyProgress(lifetimePoints, registeredTier) {
  if (!Number.isInteger(lifetimePoints) || lifetimePoints < 0 || lifetimePoints > 2147483647) throw new Error('El acumulado de puntos requiere revisión.');
  const floorPoints = lifetimePoints >= 2000 ? 2000 : lifetimePoints >= 500 ? 500 : 0;
  const nextLevelPoints = lifetimePoints >= 2000 ? null : lifetimePoints >= 500 ? 2000 : 500;
  const derivedTier = floorPoints === 2000 ? 'BLACK_VIP' : floorPoints === 500 ? 'ORO' : 'BRONCE';
  return { policyVersion: 'LOYALTY_LEVELS_V1', derivedTier, registeredTierMatches: derivedTier === registeredTier, floorPoints, nextLevelPoints,
    remainingPoints: nextLevelPoints === null ? 0 : nextLevelPoints - lifetimePoints,
    basisPoints: nextLevelPoints === null ? 10000 : Math.floor((lifetimePoints - floorPoints) * 10000 / (nextLevelPoints - floorPoints)) };
}
export function loyaltyCommand(scope, summary, fields, requestId) {
  const reason = String(fields.reason || '').trim(), reference = String(fields.reference || '').trim();
  const points = fields.action === 'POINTS' ? Number(fields.pointsDelta) : null;
  if (!isCashId(requestId) || !isCashId(summary?.clientId) || !Number.isInteger(summary.revision) || summary.revision < 0 || summary.revision > 2147483646
      || !summary.canManage || !['ENROLL', 'POINTS'].includes(fields.action) || fields.confirmed !== true || reason.length < 8 || reason.length > 200 || reference.length > 100 || hasControlCharacters(reason + reference)) throw new Error('Revisa motivo (8–200), confirmación y permiso de fidelización.');
  if (fields.action === 'ENROLL' && (typeof fields.enrolled !== 'boolean' || fields.enrolled === summary.enrolled || fields.enrolled && reference.length < 8)) throw new Error('Confirma el consentimiento voluntario y su referencia (8–100) para inscribir.');
  if (fields.action === 'POINTS' && (!summary.enrolled || !/^-?[1-9]\d{0,4}$/.test(String(fields.pointsDelta)) || !Number.isInteger(points) || points < -10000 || points > 10000 || summary.pointsBalance + points < 0 || summary.pointsBalance + points > 2147483647 || summary.lifetimePoints + Math.max(0, points) > 2147483647)) throw new Error('Indica un ajuste entero distinto de cero, hasta10000 y dentro del saldo permitido.');
  return { scope: cashScope(scope), clientId: summary.clientId, base: { revision: summary.revision, enrolled: summary.enrolled, pointsBalance: summary.pointsBalance, lifetimePoints: summary.lifetimePoints },
    payload: { requestId, expectedRevision: summary.revision, action: fields.action, enrolled: fields.action === 'ENROLL' ? fields.enrolled : null, pointsDelta: points, reason, reference, confirmed: true, policyVersion: LOYALTY_POLICY } };
}
export function restoreLoyaltyCommand(value, scope) {
  if (value?.scope?.organizationId !== scope.organizationId || value.scope.branchId !== scope.branchId) throw new Error('El intento de fidelización pertenece a otro ámbito.');
  const command = loyaltyCommand(scope, { clientId: value.clientId, ...value.base, canManage: true }, value.payload || {}, value.payload?.requestId);
  if (JSON.stringify(command) !== JSON.stringify(value)) throw new Error('El intento guardado está incompleto. Revisa el saldo e historial.');
  return command;
}
export const loyaltyStorageKey = (account, scope, api) => cashPendingKey(account, scope, api).replace('gymvip_cash:', 'gymvip_loyalty:');
