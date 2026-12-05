const fields = {
  EMPRESAS: ['nombre'],
  SEDES: ['nombre', 'ciudad', 'distrito', 'direccion', 'telefono', 'capacidad'],
  PERSONAL: ['nombres', 'apellidos', 'telefono'],
  INVENTARIO: ['cantidad_inicial'],
  MIEMBROS: ['nombres', 'apellidos', 'pais', 'fecha_nacimiento', 'telefono'],
  PLANES: ['descripcion', 'duracion_dias', 'precio_pen', 'beneficios', 'condiciones'],
  CLASES: ['categoria', 'duracion_minutos', 'capacidad'],
  PERFIL_COMERCIAL: ['titular', 'frase', 'descripcion', 'servicios_json', 'horarios_json', 'fotos_json', 'referencia_ubicacion', 'whatsapp', 'instagram', 'sitio_web'],
};
export const editableImportFields = sheet => fields[sheet] ?? [];
const same = (item, sheet, number) => item.sheetName === sheet && item.rowNumber === number;
export function updateImportDecision(decisions, sheetName, rowNumber, values) {
  if (Object.keys(values).some(field => !editableImportFields(sheetName).includes(field))) throw new Error('Campo no editable en este ámbito.');
  const old = decisions.find(item => same(item, sheetName, rowNumber));
  const fieldOverrides = { ...old?.fieldOverrides, ...values };
  const next = { sheetName, rowNumber, action: old?.action === 'EXCLUDE' ? 'EXCLUDE' : 'CORRECT', fieldOverrides };
  return [...decisions.filter(item => !same(item, sheetName, rowNumber)), next];
}
export function toggleImportExclusion(decisions, sheetName, rowNumber) {
  const old = decisions.find(item => same(item, sheetName, rowNumber));
  const rest = decisions.filter(item => !same(item, sheetName, rowNumber));
  if (old?.action === 'EXCLUDE') return Object.keys(old.fieldOverrides ?? {}).length ? [...rest, { ...old, action: 'CORRECT' }] : rest;
  return [...rest, { ...old, sheetName, rowNumber, action: 'EXCLUDE' }];
}
export function countryCorrectionProposal(preview, decisions) {
  return (preview.sampleRowsBySheet?.MIEMBROS ?? []).filter(row => {
    const choice = decisions.find(item => same(item, 'MIEMBROS', row.rowNumber));
    return choice?.action !== 'EXCLUDE' && !choice?.fieldOverrides?.pais && (
      /^(peru|perú)$/i.test(String(row.data?.pais ?? '').trim()) ||
      row.diagnostics?.some(issue => issue.field === 'pais' && issue.code === 'COUNTRY_NORMALIZED' && issue.suggestion === 'PE'));
  }).map(row => ({ sheetName: 'MIEMBROS', rowNumber: row.rowNumber, fieldOverrides: { pais: 'PE' } }));
}
