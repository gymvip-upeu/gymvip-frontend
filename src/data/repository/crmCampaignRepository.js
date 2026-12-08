import { assertRepository } from '../../domain/repository/contract.js';
import { CAMPAIGN_OPERATIONS } from '../../domain/repository/crmCampaignRepository.js';
import { mapCampaignPage, mapCampaignDetail, mapCampaignAudience } from '../mapper/crmCampaignMapper.js';
export function createCrmCampaignRepository(remote) { assertRepository(remote, CAMPAIGN_OPERATIONS, 'campaignRemote'); return Object.freeze({ list: async (scope, page, token, signal) => mapCampaignPage(await remote.list(scope, page, token, signal), page), detail: async (scope, id, token, signal) => mapCampaignDetail(await remote.detail(scope, id, token, signal), id), preview: async (...args) => mapCampaignAudience(await remote.preview(...args)), command: (...args) => remote.command(...args) }); }
