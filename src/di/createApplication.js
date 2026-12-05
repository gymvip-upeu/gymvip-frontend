import { createUiPreferencesRepository } from '../data/local/uiPreferencesRepository.js';
import { createUiPreferencesUseCases } from '../domain/usecase/uiPreferencesUseCases.js';
import { createSessionPersistence } from '../data/session/sessionPersistence.js';
import { createTelemetryRepository } from '../data/repository/telemetryRepository.js';
import { createTelemetryUseCases } from '../domain/usecase/telemetryUseCases.js';
import { createClientImportRepository } from '../data/repository/clientImportRepository.js';
import { createClientImportUseCases } from '../domain/usecase/clientImportUseCases.js';
import { createSessionRepository } from '../data/repository/sessionRepository.js';
import { createSessionUseCases } from '../domain/usecase/sessionUseCases.js';
import { createNotificationsRepository } from '../data/repository/notificationsRepository.js';
import { createNotificationsUseCases } from '../domain/usecase/notificationsUseCases.js';
import { createTemplatesRepository } from '../data/repository/templatesRepository.js';
import { createTemplatesUseCases } from '../domain/usecase/templatesUseCases.js';
import { createBrowserRepository } from '../data/repository/browserRepository.js';
import { createBrowserUseCases } from '../domain/usecase/browserUseCases.js';
import { createOperationalRepository } from '../data/repository/operationalRepository.js';
import { createOperationalUseCases } from '../domain/usecase/operationalUseCases.js';
import * as operationalRemote from '../data/remote/operationalApi.js';
import * as browserSession from '../data/session/browserSession.js';
import * as attendanceRemote from '../data/remote/attendanceApi.js';
import { createAttendanceRepository } from '../data/repository/attendanceRepository.js';
import { createAttendanceUseCases } from '../domain/usecase/attendanceUseCases.js';
import * as authRemote from '../data/remote/authApi.js';
import { createAuthRepository } from '../data/repository/authRepository.js';
import { createAuthUseCases } from '../domain/usecase/authUseCases.js';
import * as catalogRemote from '../data/remote/catalogApi.js';
import { createCatalogRepository } from '../data/repository/catalogRepository.js';
import { createCatalogUseCases } from '../domain/usecase/catalogUseCases.js';
import * as clientRemote from '../data/remote/clientApi.js';
import { createClientRepository } from '../data/repository/clientRepository.js';
import { createClientUseCases } from '../domain/usecase/clientUseCases.js';
import * as clientGuardianRemote from '../data/remote/clientGuardianApi.js';
import { createClientGuardianRepository } from '../data/repository/clientGuardianRepository.js';
import { createClientGuardianUseCases } from '../domain/usecase/clientGuardianUseCases.js';
import * as commercialChangesRemote from '../data/remote/commercialChangesApi.js';
import { createCommercialChangesRepository } from '../data/repository/commercialChangesRepository.js';
import { createCommercialChangesUseCases } from '../domain/usecase/commercialChangesUseCases.js';
import * as commsRemote from '../data/remote/commsApi.js';
import { createCommsRepository } from '../data/repository/commsRepository.js';
import { createCommsUseCases } from '../domain/usecase/commsUseCases.js';
import * as dashboardRemote from '../data/remote/dashboardApi.js';
import { createDashboardRepository } from '../data/repository/dashboardRepository.js';
import { createDashboardUseCases } from '../domain/usecase/dashboardUseCases.js';
import * as dataImportRemote from '../data/remote/dataImportApi.js';
import { createDataImportRepository } from '../data/repository/dataImportRepository.js';
import { createDataImportUseCases } from '../domain/usecase/dataImportUseCases.js';
import * as enterpriseOpsRemote from '../data/remote/enterpriseOpsApi.js';
import { createEnterpriseOpsRepository } from '../data/repository/enterpriseOpsRepository.js';
import { createEnterpriseOpsUseCases } from '../domain/usecase/enterpriseOpsUseCases.js';
import * as facilityRemote from '../data/remote/facilityApi.js';
import { createFacilityRepository } from '../data/repository/facilityRepository.js';
import { createFacilityUseCases } from '../domain/usecase/facilityUseCases.js';
import * as faqRemote from '../data/remote/faqApi.js';
import { createFaqRepository } from '../data/repository/faqRepository.js';
import { createFaqUseCases } from '../domain/usecase/faqUseCases.js';
import * as identityRemote from '../data/remote/identityApi.js';
import { createIdentityRepository } from '../data/repository/identityRepository.js';
import { createIdentityUseCases } from '../domain/usecase/identityUseCases.js';
import * as inboxRemote from '../data/remote/inboxApi.js';
import { createInboxRepository } from '../data/repository/inboxRepository.js';
import { createInboxUseCases } from '../domain/usecase/inboxUseCases.js';
import * as incidentsRemote from '../data/remote/incidentsApi.js';
import { createIncidentsRepository } from '../data/repository/incidentsRepository.js';
import { createIncidentsUseCases } from '../domain/usecase/incidentsUseCases.js';
import * as integrationDiagnosticsRemote from '../data/remote/integrationDiagnosticsApi.js';
import { createIntegrationDiagnosticsRepository } from '../data/repository/integrationDiagnosticsRepository.js';
import { createIntegrationDiagnosticsUseCases } from '../domain/usecase/integrationDiagnosticsUseCases.js';
import * as jorgeRemote from '../data/remote/jorgeApi.js';
import { createJorgeRepository } from '../data/repository/jorgeRepository.js';
import { createJorgeUseCases } from '../domain/usecase/jorgeUseCases.js';
import * as memberRemote from '../data/remote/memberApi.js';
import { createMemberRepository } from '../data/repository/memberRepository.js';
import { createMemberUseCases } from '../domain/usecase/memberUseCases.js';
import * as membershipRemote from '../data/remote/membershipApi.js';
import { createMembershipRepository } from '../data/repository/membershipRepository.js';
import { createMembershipUseCases } from '../domain/usecase/membershipUseCases.js';
import * as planRemote from '../data/remote/planApi.js';
import { createPlanRepository } from '../data/repository/planRepository.js';
import { createPlanUseCases } from '../domain/usecase/planUseCases.js';
import * as platformContextRemote from '../data/remote/platformContextApi.js';
import { createPlatformContextRepository } from '../data/repository/platformContextRepository.js';
import { createPlatformContextUseCases } from '../domain/usecase/platformContextUseCases.js';
import * as privacyRemote from '../data/remote/privacyApi.js';
import { createPrivacyRepository } from '../data/repository/privacyRepository.js';
import { createPrivacyUseCases } from '../domain/usecase/privacyUseCases.js';
import * as profileMediaRemote from '../data/remote/profileMediaApi.js';
import { createProfileMediaRepository } from '../data/repository/profileMediaRepository.js';
import { createProfileMediaUseCases } from '../domain/usecase/profileMediaUseCases.js';
import * as reminderRemote from '../data/remote/reminderApi.js';
import { createReminderRepository } from '../data/repository/reminderRepository.js';
import { createReminderUseCases } from '../domain/usecase/reminderUseCases.js';
import * as reportsRemote from '../data/remote/reportsApi.js';
import { createReportsRepository } from '../data/repository/reportsRepository.js';
import { createReportsUseCases } from '../domain/usecase/reportsUseCases.js';
import * as saasPlatformRemote from '../data/remote/saasPlatformApi.js';
import { createSaasPlatformRepository } from '../data/repository/saasPlatformRepository.js';
import { createSaasPlatformUseCases } from '../domain/usecase/saasPlatformUseCases.js';
import * as staffRemote from '../data/remote/staffApi.js';
import { createStaffRepository } from '../data/repository/staffRepository.js';
import { createStaffUseCases } from '../domain/usecase/staffUseCases.js';
import * as supplementOrderRemote from '../data/remote/supplementOrderApi.js';
import { createSupplementOrderRepository } from '../data/repository/supplementOrderRepository.js';
import { createSupplementOrderUseCases } from '../domain/usecase/supplementOrderUseCases.js';
import * as supplementStockRemote from '../data/remote/supplementStockApi.js';
import { createSupplementStockRepository } from '../data/repository/supplementStockRepository.js';
import { createSupplementStockUseCases } from '../domain/usecase/supplementStockUseCases.js';
import * as supportRemote from '../data/remote/supportApi.js';
import { createSupportRepository } from '../data/repository/supportRepository.js';
import { createSupportUseCases } from '../domain/usecase/supportUseCases.js';
import { config } from '../data/config/environment.js';
import * as telemetry from '../data/telemetry/sentry.js';
import * as browserConsent from '../data/browser/browserConsent.js';
import { createBellAudio } from '../data/browser/bellAudio.js';
import * as templateDrafts from '../data/local/templateDrafts.js';
import * as templatePreviews from '../data/local/templatePreviews.js';
import * as notifications from '../data/local/seenAlerts.js';
import { registerUnauthorizedHandler } from '../data/remote/httpClient.js';
import { setOperationalRequestScope } from '../data/session/operationalRequestScope.js';
import * as clientImport from '../data/remote/clientImportApi.js';

/** Composition root: only this layer selects concrete adapters. Overrides support isolated tests. */
export function createApplication(adapters = {}) {
 return Object.freeze({
  config,
  uiPreferences: createUiPreferencesUseCases(adapters.uiPreferences || createUiPreferencesRepository()),
  operational: createOperationalUseCases(createOperationalRepository(adapters.operational || operationalRemote)),
  attendance: createAttendanceUseCases(createAttendanceRepository(adapters.attendance || attendanceRemote)),
  auth: createAuthUseCases(createAuthRepository(adapters.auth || authRemote)),
  catalog: createCatalogUseCases(createCatalogRepository(adapters.catalog || catalogRemote)),
  client: createClientUseCases(createClientRepository(adapters.client || clientRemote)),
  clientGuardian: createClientGuardianUseCases(createClientGuardianRepository(adapters.clientGuardian || clientGuardianRemote)),
  commercialChanges: createCommercialChangesUseCases(createCommercialChangesRepository(adapters.commercialChanges || commercialChangesRemote)),
  comms: createCommsUseCases(createCommsRepository(adapters.comms || commsRemote)),
  dashboard: createDashboardUseCases(createDashboardRepository(adapters.dashboard || dashboardRemote)),
  dataImport: createDataImportUseCases(createDataImportRepository(adapters.dataImport || dataImportRemote)),
  enterpriseOps: createEnterpriseOpsUseCases(createEnterpriseOpsRepository(adapters.enterpriseOps || enterpriseOpsRemote)),
  facility: createFacilityUseCases(createFacilityRepository(adapters.facility || facilityRemote)),
  faq: createFaqUseCases(createFaqRepository(adapters.faq || faqRemote)),
  identity: createIdentityUseCases(createIdentityRepository(adapters.identity || identityRemote)),
  inbox: createInboxUseCases(createInboxRepository(adapters.inbox || inboxRemote)),
  incidents: createIncidentsUseCases(createIncidentsRepository(adapters.incidents || incidentsRemote)),
  integrationDiagnostics: createIntegrationDiagnosticsUseCases(createIntegrationDiagnosticsRepository(adapters.integrationDiagnostics || integrationDiagnosticsRemote)),
  jorge: createJorgeUseCases(createJorgeRepository(adapters.jorge || jorgeRemote)),
  member: createMemberUseCases(createMemberRepository(adapters.member || memberRemote)),
  membership: createMembershipUseCases(createMembershipRepository(adapters.membership || membershipRemote)),
  plan: createPlanUseCases(createPlanRepository(adapters.plan || planRemote)),
  platformContext: createPlatformContextUseCases(createPlatformContextRepository(adapters.platformContext || platformContextRemote)),
  privacy: createPrivacyUseCases(createPrivacyRepository(adapters.privacy || privacyRemote)),
  profileMedia: createProfileMediaUseCases(createProfileMediaRepository(adapters.profileMedia || profileMediaRemote)),
  reminder: createReminderUseCases(createReminderRepository(adapters.reminder || reminderRemote)),
  reports: createReportsUseCases(createReportsRepository(adapters.reports || reportsRemote)),
  saasPlatform: createSaasPlatformUseCases(createSaasPlatformRepository(adapters.saasPlatform || saasPlatformRemote)),
  staff: createStaffUseCases(createStaffRepository(adapters.staff || staffRemote)),
  supplementOrder: createSupplementOrderUseCases(createSupplementOrderRepository(adapters.supplementOrder || supplementOrderRemote)),
  supplementStock: createSupplementStockUseCases(createSupplementStockRepository(adapters.supplementStock || supplementStockRemote)),
  support: createSupportUseCases(createSupportRepository(adapters.support || supportRemote)),
  telemetry: createTelemetryUseCases(createTelemetryRepository(adapters.telemetry || telemetry)),
  browser: createBrowserUseCases(createBrowserRepository(adapters.browser || { ...browserConsent, createBellAudio })),
  templates: createTemplatesUseCases(createTemplatesRepository(adapters.templates || { ...templateDrafts, ...templatePreviews })),
  notifications: createNotificationsUseCases(createNotificationsRepository(adapters.notifications || notifications)),
  session: createSessionUseCases(createSessionRepository(adapters.session || { registerUnauthorizedHandler, setOperationalRequestScope, ...browserSession, ...createSessionPersistence() })),
  clientImport: createClientImportUseCases(createClientImportRepository(adapters.clientImport || clientImport)),
 });
}
