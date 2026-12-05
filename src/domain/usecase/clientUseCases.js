import { assertRepository } from '../repository/contract.js';
import { CLIENT_OPERATIONS } from '../repository/clientRepository.js';
import { validateClientRegistration } from '../model/validation/clientValidator.js';

/** Application actions depend only on the client port, never on HTTP or React. */
export function createClientUseCases(repository) {
  assertRepository(repository, CLIENT_OPERATIONS, 'client');
  const { searchClientsApi, getClientByIdApi, registerClientApi } = repository;
async function fetchClients(query = '', page = 0, size = 20, token = null) {
  return await searchClientsApi(query, page, size, token);
}

async function fetchClientById(id, token = null) {
  return await getClientByIdApi(id, token);
}

async function registerNewClient(clientData, token = null) {
  const errors = validateClientRegistration(clientData);
  if (errors.length > 0) {
    throw new Error(errors.join(' '));
  }

  const payload = {
    firstName: clientData.firstName.trim(),
    lastName: clientData.lastName.trim(),
    documentType: clientData.documentType,
    documentNumber: clientData.documentNumber.trim(),
    birthDate: clientData.birthDate,
    phone: clientData.phone && clientData.phone.trim() ? clientData.phone.trim() : null,
    email: clientData.email && clientData.email.trim() ? clientData.email.trim() : null,
  };

  return await registerClientApi(payload, token);
}
  return Object.freeze({
    searchClientsApi: (...args) => repository.searchClientsApi(...args),
    getClientByIdApi: (...args) => repository.getClientByIdApi(...args),
    registerClientApi: (...args) => repository.registerClientApi(...args),
    fetchClients,
    fetchClientById,
    registerNewClient,
  });
}
