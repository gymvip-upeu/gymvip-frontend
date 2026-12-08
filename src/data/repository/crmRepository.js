import { assertRepository } from '../../domain/repository/contract.js';
import { CRM_OPERATIONS } from '../../domain/repository/crmRepository.js';
import { mapCrmPage, mapCrmDetail, mapCrmCandidates } from '../mapper/crmMapper.js';
export function createCrmRepository(remote) { assertRepository(remote, CRM_OPERATIONS, 'crmRemote'); return Object.freeze({ list: async (scope, query, token, signal) => mapCrmPage(await remote.list(scope, query, token, signal), query), detail: async (scope, id, token, signal) => mapCrmDetail(await remote.detail(scope, id, token, signal), id), candidates: async (...args) => mapCrmCandidates(await remote.candidates(...args)), command: (...args) => remote.command(...args) }); }
