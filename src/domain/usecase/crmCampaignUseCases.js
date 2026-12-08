import { assertRepository } from '../repository/contract.js';
import { CAMPAIGN_OPERATIONS } from '../repository/crmCampaignRepository.js';
import { CAMPAIGN_SEGMENTS, restoreCampaignCommand } from '../model/crmCampaign.js';
import { cashScope, isCashId } from '../model/cashRegister.js';
export function createCrmCampaignUseCases(repository) {
  assertRepository(repository, CAMPAIGN_OPERATIONS, 'campaigns');
  return Object.freeze({
    list: (scope, page, token, signal) => { if (!Number.isInteger(page) || page < 0 || page > 5000) throw new Error('Revisa la página.'); return repository.list(cashScope(scope), page, token, signal); },
    detail: (scope, id, token, signal) => { if (!isCashId(id)) throw new Error('Selecciona una campaña del listado.'); return repository.detail(cashScope(scope), id, token, signal); },
    preview: (scope, segment, token, signal) => { if (!Object.hasOwn(CAMPAIGN_SEGMENTS, segment)) throw new Error('Selecciona audiencia.'); return repository.preview(cashScope(scope), segment, token, signal); },
    command: async (scope, input, token) => { const value = restoreCampaignCommand(input, scope), result = await repository.command(value, token);
      if (result?.requestId !== value.payload.requestId || !isCashId(result.campaignId) || value.campaignId && result.campaignId !== value.campaignId || result.revision !== (value.payload.action === 'CREATE' ? 0 : value.payload.expectedRevision + 1)) throw Object.assign(new Error('No se confirmó la campaña. Recupera el mismo intento antes de registrar otro.'), { uncertain: true }); return result;
    },
  });
}
