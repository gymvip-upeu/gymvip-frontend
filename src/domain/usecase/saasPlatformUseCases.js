import { assertRepository } from '../repository/contract.js';
import { SAAS_PLATFORM_OPERATIONS } from '../repository/saasPlatformRepository.js';
import { validateCommercialProfile } from '../model/commercialProfile.js';
import { isValidRuc, companyCreationPayload, companyApprovalPayload } from '../model/companyOnboarding.js';


/** Application actions depend only on the saasPlatform port, never on HTTP or React. */
export function createSaasPlatformUseCases(repository) {
  assertRepository(repository, SAAS_PLATFORM_OPERATIONS, 'saasPlatform');

  return Object.freeze({
    async lookupCompanyRucApi(ruc, signal) {
      if (!isValidRuc(ruc)) throw new Error('Introduce un RUC válido de 11 dígitos.');
      return repository.lookupCompanyRucApi(ruc, signal);
    },
    async createOrganizationApi(token, payload) { return repository.createOrganizationApi(token, companyCreationPayload(payload)); },
    getPlatformMetricsApi: (...args) => repository.getPlatformMetricsApi(...args),
    listSaasPlansApi: (...args) => repository.listSaasPlansApi(...args),
    listLicensesApi: (...args) => repository.listLicensesApi(...args),
    upsertLicenseApi: (...args) => repository.upsertLicenseApi(...args),
    updateLicenseStatusApi: (...args) => repository.updateLicenseStatusApi(...args),
    listCommissionRulesApi: (...args) => repository.listCommissionRulesApi(...args),
    createCommissionRuleApi: (...args) => repository.createCommissionRuleApi(...args),
    listCommissionLedgerApi: (...args) => repository.listCommissionLedgerApi(...args),
    calculateCommissionApi: (...args) => repository.calculateCommissionApi(...args),
    updateLedgerStatusApi: (...args) => repository.updateLedgerStatusApi(...args),
    calculateSimulatorApi: (...args) => repository.calculateSimulatorApi(...args),
    listCompanyRequestsApi: (...args) => repository.listCompanyRequestsApi(...args),
    reviewCompanyRequestApi: (...args) => repository.reviewCompanyRequestApi(...args),
    approveCompanyRequestApi: (token, id, trial = true, command) => repository.approveCompanyRequestApi(token, id, trial,
      command ? companyApprovalPayload(command.requestId, command.contactAuthorized) : undefined),
    resendCompanyInvitationApi: (...args) => repository.resendCompanyInvitationApi(...args),
    exportOrganizationPortableApi: (...args) => repository.exportOrganizationPortableApi(...args),
    getCommercialProfileApi: (...args) => repository.getCommercialProfileApi(...args),
    async saveCommercialProfileApi(token, form, organizationId) {
      const validation = validateCommercialProfile(form);
      if (validation) throw new Error(validation);
      return repository.saveCommercialProfileApi(token, form, organizationId);
    },
    listGroupPromotionsApi: (...args) => repository.listGroupPromotionsApi(...args),
    createGroupPromotionApi: (...args) => repository.createGroupPromotionApi(...args),
    listGymReviewsApi: (...args) => repository.listGymReviewsApi(...args),
    replyGymReviewApi: (...args) => repository.replyGymReviewApi(...args),
    recordCompanyVerificationApi: (...args) => repository.recordCompanyVerificationApi(...args),
    verifyCompanyRucApi: (...args) => repository.verifyCompanyRucApi(...args),
    recordCommissionSettlementApi: (...args) => repository.recordCommissionSettlementApi(...args),
    listCommissionSettlementsApi: (...args) => repository.listCommissionSettlementsApi(...args),
    listCompanyFiscalChecksApi: (...args) => repository.listCompanyFiscalChecksApi(...args),
  });
}
