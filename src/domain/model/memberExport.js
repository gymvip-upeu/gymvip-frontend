import { hasPermission } from '../policy/permissionsService.js';

const scopeColumns = [
  ['organizationCode', 'Código de empresa'], ['organizationName', 'Empresa'], ['branchCode', 'Código de sede'], ['branchName', 'Sede'],
];

export const exportColumns = {
  members: [
  ['memberCode', 'Código de socio'], ['firstName', 'Nombres'], ['lastName', 'Apellidos'], ['status', 'Estado'],
    ...scopeColumns,
  ],
  staff: [['firstName', 'Nombres'], ['lastName', 'Apellidos'], ['status', 'Estado'], ['roles', 'Roles'], ...scopeColumns],
  inventory: [['name', 'Producto'], ['brand', 'Marca'], ['category', 'Categoría'], ['presentation', 'Presentación'],
    ['stockAvailable', 'Disponible'], ['minStockThreshold', 'Stock mínimo'], ['pricePen', 'Precio PEN'], ...scopeColumns],
};

export function allowedExportTypes(user) {
  return ['members', ...(hasPermission(user, 'employees.read') ? ['staff'] : []), ...(hasPermission(user, 'inventory.read') ? ['inventory'] : [])];
}

export function exportCell(value) {
  return Array.isArray(value) ? value.join(', ') : String(value ?? '');
}

function csvField(value) {
  const text = exportCell(value);
  const safe = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function exportCsv(dataset, rows) {
  const columns = exportColumns[dataset];
  return [columns.map(([, label]) => csvField(label)), ...rows.map(row => columns.map(([key]) => csvField(row[key])))].map(line => line.join(',')).join('\r\n');
}

export const memberExportCsv = rows => exportCsv('members', rows);
