import { assertRepository } from '../../domain/repository/contract.js';
import { LOYALTY_OPERATIONS } from '../../domain/repository/loyaltyRepository.js';
import { mapLoyaltySummary, mapLoyaltyCandidates } from '../mapper/loyaltyMapper.js';
export function createLoyaltyRepository(remote) { assertRepository(remote, LOYALTY_OPERATIONS, 'loyaltyRemote'); return Object.freeze({ candidates: async (...args) => mapLoyaltyCandidates(await remote.candidates(...args)), summary: async (scope, client, token, signal) => mapLoyaltySummary(await remote.summary(scope, client, token, signal), scope, client), command: (...args) => remote.command(...args) }); }
