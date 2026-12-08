export const SCHEDULE_ISSUES = Object.freeze({
  STAFF_UNAVAILABLE: 'El responsable debe estar activo y asignado a esta sede.',
  SHIFT_REQUIRED: 'Registra en RRHH un turno programado de esta sede que cubra todo el horario.',
  SHIFT_REVIEW: 'Hay un turno con horario inválido. Solicita su revisión antes de programar.',
  SHIFT_OVERLAP: 'El colaborador ya tiene un turno programado en ese horario. Actualiza el listado antes de reintentar.',
  STAFF_CLASS_CONFLICT: 'El responsable tiene otra clase en ese horario. Elige otro horario o responsable.',
  STAFF_BENEFIT_CONFLICT: 'El responsable tiene otra cita de beneficios en ese horario.',
  MEMBER_CLASS_CONFLICT: 'El socio tiene una reserva de clase confirmada en ese horario.',
  MEMBER_BENEFIT_CONFLICT: 'El socio tiene otra cita de beneficios en ese horario.',
  SHIFT_COVERAGE_REQUIRED: 'El cambio dejaría una cita o clase sin turno. Conserva su cobertura antes de modificarlo.',
  PARTICIPANT_UNAVAILABLE: 'Hay una reserva confirmada que no puede mantenerse en la nueva fecha. Revisa participantes y cobertura antes de reprogramar.',
});
export const scheduleErrorMessage = code => typeof code === 'string' && code.startsWith('SCHEDULE_') && Object.hasOwn(SCHEDULE_ISSUES, code.slice(9)) ? SCHEDULE_ISSUES[code.slice(9)] : null;
