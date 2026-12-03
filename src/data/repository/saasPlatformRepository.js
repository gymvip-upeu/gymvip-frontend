import { assertRepository } from '../../domain/repository/contract.js';
import { SAAS_PLATFORM_OPERATIONS } from '../../domain/repository/saasPlatformRepository.js';
import { commercialProfileFromDto, commercialProfileToDto } from '../mapper/commercialProfileMapper.js';

/** Adapt remote functions to a stable port; do not retry uncertain writes. */
export function createSaasPlatformRepository(remote) {
  assertRepository(remote, SAAS_PLATFORM_OPERATIONS, 'saasPlatform');
  return Object.freeze({
    ...Object.fromEntries(SAAS_PLATFORM_OPERATIONS.map(name => [name, (...args) => remote[name](...args)])),
    getCommercialProfileApi: async (...args) => commercialProfileFromDto(await remote.getCommercialProfileApi(...args)),
    saveCommercialProfileApi: (token, form, organizationId) => remote.saveCommercialProfileApi(token, commercialProfileToDto(form, organizationId), organizationId),
  });
}
