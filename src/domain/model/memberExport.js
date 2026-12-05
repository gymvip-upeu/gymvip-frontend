import { hasPermission, normalizeRoleCode } from '../policy/permissionsService.js';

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
  assets: [['assetCode', 'Código de activo'], ['name', 'Activo'], ['category', 'Categoría'], ['brand', 'Marca'],
    ['operationalStatus', 'Estado operativo'], ...scopeColumns],
  kardex: [['name', 'Producto'], ['movementType', 'Movimiento'], ['quantityDelta', 'Variación'], ['stockAfter', 'Saldo'],
    ['createdAtUtc', 'Fecha y hora (UTC)'], ...scopeColumns],
};

export function allowedExportTypes(user, scope) {
  const branchManager = user?.roles?.some(role => normalizeRoleCode(role) === 'GERENTE_SEDE');
  const staff = hasPermission(user, 'employees.read') && (!branchManager || scope === 'SEDE');
  return ['members', ...(staff ? ['staff'] : []), ...(hasPermission(user, 'inventory.read') ? ['inventory', 'assets', 'kardex'] : [])];
}

export function exportCell(value) {
  return Array.isArray(value) ? value.join(', ') : String(value ?? '');
}

function csvField(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  const text = exportCell(value);
  const safe = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/u.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function exportCsv(dataset, rows) {
  const columns = exportColumns[dataset];
  return [columns.map(([, label]) => csvField(label)), ...rows.map(row => columns.map(([key]) => csvField(row[key])))].map(line => line.join(',')).join('\r\n');
}

export const memberExportCsv = rows => exportCsv('members', rows);
