import { httpClient } from './httpClient.js';

const path = '/api/v1/system/integrations';
import { activeIntegrationChecks } from '../../domain/policy/integrationChecks.js';
export { activeIntegrationChecks } from '../../domain/policy/integrationChecks.js';

export async function getIntegrationDiagnostics(token, signal) {
  const response = await httpClient(path, { signal }, token);
  if (response.status === 404 || response.status === 405) {
    const legacy = await httpClient('/api/v1/system/status', { signal }, token);
    if (!legacy.ok) throw new Error('No se pudo consultar el diagnóstico.');
    const status = await legacy.json();
    return {
      environment: { platform: status.runtime?.platform, revision: status.runtime?.revision },
      providers: [],
      history: [],
      legacy: true,
    };
  }
  if (!response.ok) throw new Error('No se pudo consultar el diagnóstico.');
  return response.json();
}

export async function checkIntegrationProvider(providerId, token, signal) {
  if (!activeIntegrationChecks.has(providerId)) throw new Error('La comprobación individual no está disponible.');
  const response = await httpClient(path + '/checks/' + providerId, { method: 'POST', signal }, token);
  if (!response.ok) {
    throw Object.assign(new Error(response.status === 429
      ? 'La comprobación se realizó hace poco. Espera y vuelve a intentarlo.'
      : 'No se pudo completar la comprobación.'), { status: response.status });
  }
  return response.json();
}
