const isNumericSearch = value => /^\d[\d\s]*$/.test(value.trim());

export function limitCompanySearch(value) {
  const digits = isNumericSearch(value) ? value.replace(/\s/g, '') : '';
  return digits.length > 11 ? digits.slice(0, 11) : value.slice(0, 120);
}

function normalize(value) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es-PE');
}

export function matchesCompanySearch(fields, query) {
  const searchable = normalize(fields.join(' '));
  const text = normalize(query.trim());
  return (isNumericSearch(text) && searchable.includes(text.replace(/\s/g, '')))
    || text.split(/\s+/).every(word => searchable.includes(word));
}
