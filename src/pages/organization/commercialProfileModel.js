export const WEEK = [
  ['monday', 'Lunes'], ['tuesday', 'Martes'], ['wednesday', 'Miércoles'],
  ['thursday', 'Jueves'], ['friday', 'Viernes'], ['saturday', 'Sábado'], ['sunday', 'Domingo'],
];

export const emptyService = () => ({ title: '', description: '', imageUrl: '', videoUrl: '' });

export function readJson(value, fallback) {
  try { return typeof value === 'string' ? JSON.parse(value) ?? fallback : value ?? fallback; }
  catch { return fallback; }
}

export function safeMediaUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  if (/^\/api\/v1\/public\/media\/[a-zA-Z0-9-]+$/.test(value)) return value;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

export function readServices(value, amenities) {
  const structured = readJson(value, []);
  const legacy = readJson(amenities, []);
  const items = Array.isArray(structured) && structured.length ? structured : Array.isArray(legacy) ? legacy : [];
  return items.map((item) => typeof item === 'string'
    ? { ...emptyService(), title: item }
    : { ...emptyService(), ...Object.fromEntries(['title', 'description', 'imageUrl', 'videoUrl'].map(key => [key, typeof item?.[key] === 'string' ? item[key] : ''])) });
}

export function readSchedule(value) {
  const source = readJson(value, {});
  return Object.fromEntries(WEEK.map(([day], index) => {
    const raw = String(source?.[day] ?? (index < 5 ? source?.weekdays : '') ?? '').trim();
    if (!raw || /^cerrado$/i.test(raw)) return [day, { closed: true, intervals: [] }];
    const intervals = Array.from(raw.matchAll(/(\d{1,2}:\d{2})\s*[-–—]\s*(\d{1,2}:\d{2})/g))
      .map(([, open, close]) => ({ open: open.padStart(5, '0'), close: close.padStart(5, '0') }));
    const remainder = raw.replace(/(\d{1,2}:\d{2})\s*[-–—]\s*(\d{1,2}:\d{2})/g, '').replace(/[\s|,;/]+/g, '');
    return [day, { closed: false, intervals, ...(!intervals.length || remainder ? { unrecognized: raw } : {}) }];
  }));
}

export function serializeSchedule(hours) {
  return JSON.stringify(Object.fromEntries(WEEK.map(([day]) => {
    const value = hours[day];
    return [day, value.closed ? 'Cerrado' : value.unrecognized || value.intervals.map(({ open, close }) => `${open} - ${close}`).join(' | ')];
  })));
}

export function moveItem(items, index, direction) {
  const target = index + direction;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function validateCommercialProfile(form) {
  if (!form.headline.trim()) return 'Escribe el nombre o titular comercial de tu gimnasio.';
  if (form.slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug)) return 'La dirección pública solo admite letras minúsculas, números y guiones entre palabras.';
  if (form.services.length > 30) return 'Puedes publicar hasta 30 servicios. Elimina los que ya no necesites.';
  if (form.gallery.length > 8) return 'Puedes publicar hasta 8 fotos. Elimina alguna antes de añadir otra.';
  if (form.locationReference?.length > 600) return 'La referencia de ubicación debe tener como máximo 600 caracteres.';
  for (const service of form.services) {
    if (!service.title.trim()) return 'Cada servicio necesita un título. Complétalo o elimina la tarjeta vacía.';
    if (service.title.trim().length > 120 || service.description?.length > 1000) return 'Cada servicio admite un título de hasta 120 caracteres y una descripción de hasta 1000.';
    if (service.imageUrl && !safeMediaUrl(service.imageUrl)) return 'Revisa el enlace de imagen de tus servicios: usa HTTPS.';
    if (service.videoUrl && (!safeMediaUrl(service.videoUrl) || service.videoUrl.startsWith('/'))) return 'La referencia de video debe ser un enlace HTTPS válido.';
  }
  if (form.gallery.some(url => !safeMediaUrl(url))) return 'Revisa los enlaces de imagen: usa HTTPS o una foto subida desde esta ficha.';
  if (form.websiteUrl && (!safeMediaUrl(form.websiteUrl) || form.websiteUrl.startsWith('/'))) return 'El sitio web debe comenzar con https:// y no incluir credenciales.';
  for (const [day, label] of WEEK) {
    const hours = form.hours[day];
    if (hours.closed) continue;
    if (hours.unrecognized) return `Actualiza el horario de ${label.toLowerCase()} usando los intervalos.`;
    if (!hours.intervals.length) return `Añade al menos un intervalo para ${label.toLowerCase()} o marca el día como cerrado.`;
    const intervals = [...hours.intervals].sort((a, b) => a.open.localeCompare(b.open));
    for (let index = 0; index < intervals.length; index++) {
      const { open, close } = intervals[index];
      if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(open) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(close) || close <= open) return `El cierre de ${label.toLowerCase()} debe ser posterior a la apertura. Divide los horarios nocturnos en dos días.`;
      if (index && intervals[index - 1].close > open) return `Los intervalos de ${label.toLowerCase()} se superponen. Ajusta la apertura o el cierre.`;
    }
  }
  return '';
}
