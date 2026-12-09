export const PLAN_ACCESS_MODES = Object.freeze([
  { value: 'INDIVIDUAL', label: 'Individual' }, { value: 'FAMILY', label: 'Familiar' },
  { value: 'STUDENT', label: 'Estudiantil' }, { value: 'SESSIONS', label: 'Por sesiones' },
  { value: 'CORPORATE', label: 'Corporativo' },
]);

export function planAccessTermsPayload(terms) {
  if (!terms || !PLAN_ACCESS_MODES.some(mode => mode.value === terms.mode)) throw new Error('Selecciona una modalidad de plan.');
  if (!/^\d+$/.test(String(terms.maxMembers))) throw new Error('El límite de personas debe ser entero.');
  const maxMembers = Number(terms.maxMembers);
  if (!Number.isSafeInteger(maxMembers) || (terms.mode === 'FAMILY' ? maxMembers < 2 || maxMembers > 20 : terms.mode === 'CORPORATE' ? maxMembers < 1 || maxMembers > 200 : maxMembers !== 1)) {
    throw new Error('Revisa el límite: familiar de 2 a 20 personas; corporativo de 1 a 200 nominados; las otras modalidades son individuales.');
  }
  let includedSessions = null;
  if (terms.mode === 'SESSIONS') {
    if (!/^\d+$/.test(String(terms.includedSessions))) throw new Error('Indica un número entero de sesiones.');
    includedSessions = Number(terms.includedSessions);
    if (!Number.isSafeInteger(includedSessions) || includedSessions < 1 || includedSessions > 10000) throw new Error('Indica de 1 a 10000 sesiones por período.');
  } else if (terms.includedSessions !== null && terms.includedSessions !== undefined) {
    throw new Error('Solo la modalidad por sesiones admite un paquete de asistencias.');
  }
  return { mode: terms.mode, maxMembers, includedSessions };
}

export function readPlanAccessTerms(value) {
  if (value === undefined) return { mode: 'INDIVIDUAL', maxMembers: 1, includedSessions: null };
  if (!value || typeof value.maxMembers !== 'number' || (value.mode === 'SESSIONS' && typeof value.includedSessions !== 'number')) {
    throw new Error('No pudimos interpretar las condiciones del plan. Actualiza el catálogo.');
  }
  return planAccessTermsPayload(value);
}

export function planAccessDescription(value) {
  try {
    const terms = readPlanAccessTerms(value);
    return terms.mode === 'FAMILY' ? `Familiar · hasta ${terms.maxMembers} personas, incluido titular`
      : terms.mode === 'CORPORATE' ? `Corporativo · hasta ${terms.maxMembers} beneficiarios nominados; pago centralizado`
      : terms.mode === 'STUDENT' ? 'Estudiantil · acreditación verificada para todo el período'
      : terms.mode === 'SESSIONS' ? `${terms.includedSessions} sesiones por período · sin acumulación tras vencer`
      : 'Individual';
  } catch { return 'Condiciones pendientes de confirmar'; }
}

export function requireSavedPlanTerms(result, expected) {
  let saved;
  try { saved = readPlanAccessTerms(result?.accessTerms); } catch { saved = null; }
  if (!result || typeof result.id !== 'string' || !/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i.test(result.id)
      || !Number.isSafeInteger(result.version) || result.version < 1 || !saved || saved.mode !== expected.mode || saved.maxMembers !== expected.maxMembers || saved.includedSessions !== expected.includedSessions) {
    throw Object.assign(new Error('No pudimos confirmar la modalidad guardada. Actualiza el catálogo antes de repetir el cambio; el servidor puede requerir una actualización.'), { uncertain: true });
  }
  return result;
}
