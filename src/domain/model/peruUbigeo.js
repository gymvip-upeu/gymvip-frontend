import catalogue from './peru-ubigeo.json' with { type: 'json' };

// Snapshot shared with gymvip-publico/src/core/models/peru-ubigeo.json.
// Source and reproducible extraction: gymvip-publico/scripts/generate-ubigeo.py
// (INEI DISTRITO cartographic catalogue). No provider call is needed to select a location.
export const peruDepartments = catalogue;
export const locationLabel = value => String(value || '').toLocaleLowerCase('es-PE')
  .replace(/(^|\s|-)\p{L}/gu, match => match.toLocaleUpperCase('es-PE'));
export const peruProvinces = departmentCode => catalogue.find(row => row.code === departmentCode)?.provinces || [];
export const peruDistricts = (departmentCode, provinceCode) => peruProvinces(departmentCode).find(row => row.code === provinceCode)?.districts || [];

export function selectedPeruLocation(departmentCode, provinceCode, districtCode) {
  const province = peruProvinces(departmentCode).find(row => row.code === provinceCode);
  const district = province?.districts.find(row => row.code === districtCode);
  if (!province || !district) throw new Error('Selecciona una ciudad y un distrito de la misma ubicación.');
  return { city:locationLabel(province.name), district:locationLabel(district.name) };
}
