const headers = ['Empresa', 'Sede', 'Hoja', 'Fila', 'Estado', 'Campo', 'Código de error', 'Mensaje',
  'Corrección sugerida', 'Tipo de dependencia', 'Acción requerida'];

function redact(value) {
  return String(value ?? '')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[correo oculto]')
    .replace(/\b\d{8,}\b/g, '[documento oculto]')
    .replace(/\+?\d[\d ()-]{6,}\d/g, value => value.replace(/\D/g, '').length >= 8 ? '[contacto oculto]' : value)
    .replace(/\b(password|contraseña|token|secret|clave)\s*[:=]\s*\S+/gi, '$1=[oculto]');
}

function cell(value) {
  let text = redact(value);
  const firstPrintable = [...text].find(character => character.charCodeAt(0) > 31 && !/\s/u.test(character));
  if (/^[=+\-@]$/u.test(firstPrintable ?? "") || /^[\t\r\n]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

const fallback = {
  PENDING_APPROVAL: ['COMPANY_APPROVAL_REQUIRED', 'COMPANY_APPROVAL', 'Abrir el flujo autorizado de afiliación y aprobación.'],
  PENDING_TRAINER: ['TRAINER_ACTIVATION_REQUIRED', 'TRAINER_ACTIVATION', 'Activar al entrenador autorizado de la sede y reanudar.'],
  ERROR: ['ROW_VALIDATION_ERROR', 'NONE', 'Corregir los campos indicados y volver a validar.'],
  DUPLICATE: ['DUPLICATE_ROW', 'IDENTITY', 'Revisar la identidad duplicada sin reasignar fichas.'],
  EXCLUDED: ['ROW_EXCLUDED', 'NONE', 'Restaurar la fila si debe participar y volver a validar.'],
  EXISTING: ['ALREADY_EXISTS', 'NONE', 'Se conserva el registro existente.'],
  VALID: ['VALID_ROW', 'NONE', 'Revisar la vista previa antes de confirmar.'],
};

function code(value, defaultValue) {
  return /^[A-Z_0-9]{1,80}$/.test(value ?? '') ? value : defaultValue;
}

function contextCode(value) {
  if (!value) return '';
  return /^[a-z0-9][a-z0-9-]{0,59}$/.test(value) ? value : '[código inválido]';
}

/** Exports the complete authorized preview, independent of UI pagination or filters.
 * Never exports the uploaded record, document, email or arbitrary correction values.
 */
export function buildValidationReport(preview, decisions = []) {
  const groups = Object.entries(preview?.sampleRowsBySheet ?? {});
  const count = groups.reduce((total, [, rows]) => total + (Array.isArray(rows) ? rows.length : 0), 0);
  if (!Number.isSafeInteger(preview?.totalRecords) || count !== preview.totalRecords || count > 2000) {
    throw new Error('El análisis no incluye el lote completo. Vuelve a validar antes de descargar el reporte.');
  }
  const excluded = new Set(decisions.filter(item => item.action === 'EXCLUDE')
    .map(item => `${item.sheetName}:${item.rowNumber}`));
  const lines = [headers.map(cell).join(',')];
  for (const [sheet, rows] of groups) for (const row of rows) {
    if (!Number.isSafeInteger(row.rowNumber) || row.rowNumber < 2 || row.rowNumber > 2001) {
      throw new Error('El análisis completo contiene una referencia de fila inválida.');
    }
    const status = excluded.has(`${sheet}:${row.rowNumber}`) ? 'EXCLUDED' : code(row.status, 'ERROR');
    const [defaultCode, dependency, action] = fallback[status] ?? fallback.ERROR;
    const diagnostics = row.diagnostics?.length ? row.diagnostics
      : (row.issues?.length ? row.issues : ['']).map(message => ({ message }));
    for (const issue of diagnostics) {
      const field = /^[a-z_]{1,60}$/.test(issue.field ?? '') ? issue.field : '';
      // Country suggestions are catalog values; other suggestions can contain personal data.
      const suggestion = field === 'pais' && /^[A-Z]{2}$/.test(issue.suggestion ?? '') ? issue.suggestion : '';
      lines.push([
        contextCode(row.data?.empresa_codigo ?? row.entityCode ?? ''), contextCode(row.data?.sede_codigo ?? ''), sheet, row.rowNumber,
        status, field, code(issue.code, defaultCode), issue.message ?? '', suggestion,
        code(issue.dependencyType, dependency), issue.requiredAction ?? action,
      ].map(cell).join(','));
    }
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}
