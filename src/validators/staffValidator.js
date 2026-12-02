// ==============================================================================
// GYM VIP — Validador UX de Cuentas y Personal (HU-04 / Enterprise RBAC)
// ==============================================================================

export const STAFF_ROLES = [
  { value: 'SUPER_ADMIN', label: 'Super Administrador (Plataforma SaaS Global)', privileged: true, level: 'PLATFORM' },
  { value: 'ADMIN_EMPRESA', label: 'Administrador de Empresa (Gestión Corporativa Total)', privileged: true, level: 'ORGANIZATION' },
  { value: 'GERENTE_GENERAL', label: 'Gerente General (Finanzas, Catálogo y Sedes)', privileged: false, level: 'ORGANIZATION' },
  { value: 'GERENTE_SEDE', label: 'Responsable de sede', privileged: false, level: 'BRANCH' },
  { value: 'RECEPCION', label: 'Colaborador', privileged: false, level: 'BRANCH' },
  { value: 'ENTRENADOR', label: 'Entrenador', privileged: false, level: 'BRANCH' },
  { value: 'AUDITOR_EMPRESA', label: 'Auditor empresarial', privileged: false, level: 'ORGANIZATION' },
  { value: 'SOPORTE_PLATAFORMA', label: 'Soporte de Plataforma (Tickets asignados)', privileged: true, level: 'PLATFORM' },
  { value: 'CONTADOR', label: 'Contabilidad', privileged: false, level: 'ORGANIZATION' },
  { value: 'RECURSOS_HUMANOS', label: 'Recursos Humanos', privileged: false, level: 'ORGANIZATION' },
];

export const RETIRED_STAFF_ROLES = [
  { value: 'ENTRENADOR_JEFE', label: 'Entrenador Jefe (Rutinas, Clases y Metodología)', privileged: false, level: 'BRANCH' },
  { value: 'CAJERO', label: 'Caja', privileged: false, level: 'BRANCH' },
  { value: 'INVENTARIO', label: 'Inventario', privileged: false, level: 'BRANCH' },
  { value: 'COMPRAS', label: 'Compras', privileged: false, level: 'BRANCH' },
  { value: 'MARKETING', label: 'Marketing', privileged: false, level: 'BRANCH' },
  { value: 'ATENCION_CLIENTE', label: 'Atención al Cliente', privileged: false, level: 'BRANCH' },
  { value: 'MANTENIMIENTO', label: 'Mantenimiento', privileged: false, level: 'BRANCH' },
];

export function isCurrentStaffAccount(actor, account) {
  if (!actor || !account) return false;
  if (actor.id && account.id) return actor.id === account.id;
  const email = String(actor.email || '').trim().toLowerCase();
  return Boolean(email && email === String(account.email || '').trim().toLowerCase());
}

export function isPrivilegedStaffRole(code, definitions = []) {
  const normalized = String(code || '').trim().toUpperCase().replace(/^ROLE_/, '');
  return normalized === 'ADMIN' || STAFF_ROLES.some(role => role.value === normalized && role.privileged)
    || definitions.some(role => role.code === normalized && role.privileged === true);
}

export function ordinaryAssignableStaffRoles(definitions = []) {
  return definitions.filter(role => role?.code && !isPrivilegedStaffRole(role.code, definitions));
}

export function validateOrdinaryStaffRole(code, definitions = [], currentRoles = []) {
  if (isPrivilegedStaffRole(code, definitions) || currentRoles.some(role => isPrivilegedStaffRole(role, definitions))) {
    return 'Los cambios de roles privilegiados requieren la acción Privilegios con contraseña, el código de tu app autenticadora y un motivo.';
  }
  return ordinaryAssignableStaffRoles(definitions).some(role => role.code === code)
    ? '' : 'Selecciona un rol operativo autorizado para esta cuenta.';
}

export function validateStaffCreation(email, password, role) {
  const errors = [];
  if (!email || !email.trim()) {
    errors.push('El correo institucional es obligatorio.');
  } else if (!email.includes('@')) {
    errors.push('Debe ingresar un correo electrónico válido.');
  }

  if (!password || password.length < 8) {
    errors.push('La contraseña debe tener al menos 8 caracteres.');
  }

  if (!role || !STAFF_ROLES.some((item) => item.value === role)) {
    errors.push('Debe seleccionar un rol de personal válido.');
  }
  if (isPrivilegedStaffRole(role)) {
    errors.push('Los roles privilegiados requieren la acción Privilegios; crea primero una cuenta con un rol operativo autorizado.');
  }

  return errors;
}
