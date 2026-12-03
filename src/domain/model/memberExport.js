const columns = [
  ['memberCode', 'Código de socio'], ['firstName', 'Nombres'], ['lastName', 'Apellidos'], ['status', 'Estado'],
  ['organizationCode', 'Código de empresa'], ['organizationName', 'Empresa'], ['branchCode', 'Código de sede'], ['branchName', 'Sede'],
];

function csvField(value) {
  const text = String(value ?? '');
  const safe = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function memberExportCsv(rows) {
  return [columns.map(([, label]) => csvField(label)), ...rows.map(row => columns.map(([key]) => csvField(row[key])))].map(line => line.join(',')).join('\r\n');
}
