/** Deterministic rules over already-authorized aggregates. No prediction, LLM or side effect. */
export function operationsInsights(report, limit = 12) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new Error('Selecciona un límite válido de señales.');
  const rules = [
    { id: 'missing', value: row => row.finance?.unregisteredOrders, label: 'pedidos verificados sin registro común', basis: 'Cola actual, independiente del período.', action: 'cash', permission: 'payments.read', severity: 'warning' },
    { id: 'review', value: row => row.finance?.reviewedPayments, label: 'cobros que requieren revisión', basis: 'Cola actual. No implica un cobro fallido ni autoriza devolver dinero.', action: 'cash', permission: 'payments.read', severity: 'warning' },
    { id: 'variance', value: row => row.finance?.cashClosuresWithVariance, label: 'arqueos con diferencia', basis: 'Cierres registrados en el período aplicado. No implica fraude.', action: 'cash', permission: 'payments.read', severity: 'warning' },
    { id: 'quarantine', value: row => row.quarantinedUnits, label: 'unidades retenidas para inspección', basis: 'Saldo actual de cuarentena. Requiere inspección física antes de liberar.', action: 'inventory', permission: 'inventory.read', severity: 'warning' },
    { id: 'expiry', value: row => row.expiringMembers, label: 'miembros con membresía directa por vencer en7 días', basis: 'Situación actual; revisar cobertura antes de contactar.', action: 'clients', permission: 'members.read', severity: 'info' },
    { id: 'absence', value: row => row.withoutAttendance14Days, label: 'miembros sin registro de asistencia en14 días', basis: 'Asignados actualmente a esta sede. No es una predicción de abandono.', action: 'clients', permission: 'members.read', severity: 'info' },
  ];
  const items = [];
  for (const rule of rules) for (const branch of report.branches) {
    const value = rule.value(branch);
    if (Number.isSafeInteger(value) && value > 0) items.push({ id: rule.id + ':' + branch.id, branchId: branch.id, branchName: branch.name, count: value, label: rule.label, basis: rule.basis, target: rule.action, permission: rule.permission, severity: rule.severity });
  }
  return { items: items.slice(0, limit), omitted: Math.max(0, items.length - limit) };
}
