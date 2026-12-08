import { httpClient } from './httpClient.js';
import { scheduleErrorMessage } from '../../domain/model/scheduleAvailability.js';
/** No response bodies or infrastructure exceptions reach the operator. Never retries a write automatically. */
export async function identifiedRequest(path, options, token, subject) {
  let response;
  try { response = await httpClient(path, options, token); }
  catch (failure) { if (failure.name === 'AbortError') throw failure; throw Object.assign(new Error(`No se confirmó ${subject}. Reintenta la consulta o recupera el mismo intento.`), { uncertain: options.method === 'POST' }); }
  if (!response.ok) { const scheduleMessage = response.status === 409 ? scheduleErrorMessage((await response.json().catch(() => null))?.code) : null;
    throw Object.assign(new Error(scheduleMessage || (response.status === 400 ? 'Revisa los datos y la confirmación.' : response.status === 409 ? 'El registro o su revisión cambió. Consulta el estado antes de otra operación.'
    : response.status === 401 ? 'Tu sesión venció. Vuelve a ingresar.' : response.status === 403 ? 'Tu cuenta no permite esta acción en la empresa y sede seleccionadas.'
    : response.status === 404 ? 'El registro no está disponible o el servidor necesita actualizarse.' : `No se confirmó ${subject}. Recupera el mismo intento antes de registrar otro.`)),
    { status: response.status, uncertain: options.method === 'POST' && ![400, 409].includes(response.status) }); }
  try { return await response.json(); } catch { throw Object.assign(new Error('No se pudo interpretar el resultado. Actualiza o recupera el intento pendiente.'), { uncertain: options.method === 'POST' }); }
}
