import { httpClient } from './httpClient.js';
export async function report(scope, query, token, signal) {
  const params = new URLSearchParams({ organizationId: scope.organizationId, ...query });
  if (scope.branchId) params.set('branchId', scope.branchId);
  let response;
  try { response = await httpClient('/api/v1/analytics/operations?' + params, { method: 'GET', signal }, token); }
  catch (failure) { if (failure.name === 'AbortError') throw failure; throw new Error('No pudimos consultar los indicadores. Reintenta con la misma empresa y período.', { cause: failure }); }
  if (!response.ok) throw new Error(response.status === 403 ? 'Tu cuenta no permite estos indicadores en el ámbito seleccionado.'
    : response.status === 401 ? 'Tu sesión venció. Vuelve a ingresar.' : response.status === 400 ? 'Revisa empresa, sede y fechas del período.'
    : response.status === 404 ? 'El servidor necesita actualizarse para mostrar estos indicadores.' : 'No pudimos cargar los indicadores. Reintenta la consulta.');
  try { return await response.json(); } catch { throw new Error('La respuesta no pudo interpretarse. Vuelve a consultar los indicadores.'); }
}
