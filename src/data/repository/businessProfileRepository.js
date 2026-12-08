import { assertRepository } from '../../domain/repository/contract.js';
import { BUSINESS_PROFILE_OPERATIONS } from '../../domain/repository/businessProfileRepository.js';
import { businessTypesFromDto, businessProfileFromDto } from '../mapper/businessProfileMapper.js';

export function createBusinessProfileRepository(remote) {
  assertRepository(remote, BUSINESS_PROFILE_OPERATIONS, 'businessProfile');
  return Object.freeze({
    listTypes: async (token, signal) => businessTypesFromDto(await remote.listTypes(token, signal)),
    read: async (organizationId, token, signal) => businessProfileFromDto(await remote.read(organizationId, token, signal), organizationId),
    save: async (organizationId, payload, token, signal) => businessProfileFromDto(await remote.save(organizationId, payload, token, signal), organizationId),
  });
}
