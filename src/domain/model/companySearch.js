export function limitCompanySearch(value) {
  const trimmed = value.trim();
  return /^\d[\d\s]*$/.test(trimmed) ? trimmed.replace(/\s/g, '').slice(0, 11) : value.slice(0, 120);
}

function normalize(value) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es-PE');
}

export function matchesCompanySearch(fields, query) {
  const searchable = normalize(fields.join(' '));
  return normalize(query.trim()).split(/\s+/).every(word => searchable.includes(word));
}
