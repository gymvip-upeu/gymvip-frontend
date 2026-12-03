import { isSuperAdminAccount } from '../policy/permissionsService.js';

export function isValidRuc(value) {
  if (!/^[0-9]{11}$/.test(value || '')) return false;
  const sum = [5,4,3,2,7,6,5,4,3,2].reduce((total, weight, i) => total + weight * Number(value[i]), 0);
  const digit = 11 - sum % 11;
  return Number(value[10]) === (digit === 10 ? 0 : digit === 11 ? 1 : digit);
}
export const canCreateCompany = user => isSuperAdminAccount(user) && !user?.mfaEnrollmentRequired;
export const canRequestCompanyApproval = request => Boolean(request && !request.approvedOrganizationId
  && ['RECIBIDA', 'EN_REVISION', 'OBSERVADA'].includes(request.status));
export function companyApprovalPayload(requestId, contactAuthorized) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId || '')) throw new Error('Falta la referencia de la operación.');
  if (contactAuthorized !== true) throw new Error('Debes autorizar al contacto para administrar la empresa.');
  return { requestId, contactAuthorized: true };
}
export const companyFieldLimits = Object.freeze({
  commercialName: 150,
  city: 100,
  district: 100,
  contactName: 150,
  contactEmail: 160,
  contactPhone: 40,
  requestedPlanCode: 40,
});
export const companyCountLimits = Object.freeze({
  branchesCount: Object.freeze({ min: 1, max: 100 }),
  estimatedMembers: Object.freeze({ min: 0, max: 1000000 }),
});

export function companyCreationPayload(input) {
  const command = companyApprovalPayload(input.requestId, input.contactAuthorized);
  if (!isValidRuc(input.ruc)) throw new Error('Introduce un RUC válido de 11 dígitos.');
  const payload = { ...command, ruc: input.ruc, startTrial: input.startTrial === true };
  for (const [field, max] of Object.entries(companyFieldLimits)) {
    const value = String(input[field] || '').trim();
    if (!value || value.length > max) throw new Error('Completa los datos de empresa y contacto dentro de la longitud permitida.');
    payload[field] = value;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.contactEmail)) throw new Error('Introduce el correo del contacto.');
  for (const [field, { min, max }] of Object.entries(companyCountLimits)) {
    const raw = input[field];
    const value = typeof raw === 'number' || (typeof raw === 'string' && raw.trim()) ? Number(raw) : NaN;
    if (!Number.isInteger(value) || value < min || value > max) throw new Error('Revisa las cantidades estimadas.');
    payload[field] = value;
  }
  return payload;
}
export function companyOnboardingError(code) {
  return ({
    INVALID_RUC:'Introduce un RUC válido de 11 dígitos.',
    DOCUMENT_NOT_FOUND:'No encontramos ese RUC. Revisa el número e inténtalo nuevamente.',
    RATE_LIMITED:'Alcanzaste el límite de consultas. Espera unos minutos antes de reintentar.',
    PROVIDER_QUOTA_EXCEEDED:'La consulta fiscal alcanzó su cuota. La solicitud puede conservarse pendiente.',
    PROVIDER_UNAVAILABLE:'La consulta fiscal no está disponible. Conserva la solicitud pendiente y reintenta después.',
    PROVIDER_INVALID_RESPONSE:'No pudimos confirmar la información fiscal. Reintenta después.',
    FISCAL_NOT_ELIGIBLE:'El RUC debe estar ACTIVO y HABIDO para crear la empresa.',
    COMPANY_ALREADY_EXISTS:'Ese RUC ya tiene una empresa registrada. Consúltala en Empresas y sedes.',
    CONTACT_ACCOUNT_CONFLICT:'El correo pertenece a otra cuenta. Revisa el contacto antes de continuar.',
    COMMAND_PAYLOAD_CONFLICT:'Esta operación ya tiene otros datos. Consulta el resultado antes de iniciar otra.',
    CONTACT_AUTHORIZATION_REQUIRED:'Confirma la autorización del contacto para continuar.',
    LEGAL_ACCEPTANCE_REQUIRED:'El contacto debe aceptar las condiciones vigentes.',
    LEGAL_VERSION_OUTDATED:'Las condiciones cambiaron. Actualiza la página y vuelve a revisarlas.',
    INVITATION_INVALID_OR_EXPIRED:'El enlace venció o ya fue utilizado. Solicita una nueva invitación al administrador de plataforma.',
  })[code] || 'No pudimos confirmar la operación. Consulta el listado antes de reintentar.';
}
