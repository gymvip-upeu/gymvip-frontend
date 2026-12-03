import { assertRepository } from '../repository/contract.js';
import { COMMS_OPERATIONS } from '../repository/commsRepository.js';
import { normalizeDispatch } from '../model/communications.js';

/** Application actions depend only on the comms port, never on HTTP or React. */
export function createCommsUseCases(repository) {
  assertRepository(repository, COMMS_OPERATIONS, 'comms');
  const { getCommunicationsApi } = repository;
async function readWhatsAppDispatches(token, signal) {
  const rows = [];
  const ids = new Set();
  let totalPages = 1;
  let warning = '';
  for (let page = 0; page < totalPages; page += 1) {
    const response = await getCommunicationsApi({ channel: 'WHATSAPP', page, size: 100, signal }, token);
    const content = Array.isArray(response) ? response : response?.content;
    if (!Array.isArray(content)) throw new Error('El historial devolvió una respuesta inválida.');
    warning = response.warning ? 'El historial muestra los registros de respaldo disponibles.' : '';
    if (warning) rows.length = 0;
    for (const row of content) {
      if (row.channel !== 'WHATSAPP' || (!warning && ids.has(row.id))) continue;
      ids.add(row.id);
      rows.push(normalizeDispatch(row));
    }
    totalPages = warning ? 1 : Number(response.totalPages) || 1;
  }
  return { rows, warning };
}
  return Object.freeze({
    getCommunicationsApi: (...args) => repository.getCommunicationsApi(...args),
    retryCommunicationApi: (...args) => repository.retryCommunicationApi(...args),
    readWhatsAppDispatches,
  });
}
