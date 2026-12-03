import { assertRepository } from '../repository/contract.js';
import { DATA_IMPORT_OPERATIONS } from '../repository/dataImportRepository.js';


/** Application actions depend only on the dataImport port, never on HTTP or React. */
export function createDataImportUseCases(repository) {
  assertRepository(repository, DATA_IMPORT_OPERATIONS, 'dataImport');

  return Object.freeze({
    importScopeQuery: (...args) => repository.importScopeQuery(...args),
    getDataImportScopesApi: (...args) => repository.getDataImportScopesApi(...args),
    downloadDataImportTemplate: (...args) => repository.downloadDataImportTemplate(...args),
    previewDataImportApi: (...args) => repository.previewDataImportApi(...args),
    downloadCorrectedDataImportApi: (...args) => repository.downloadCorrectedDataImportApi(...args),
    confirmDataImportApi: (...args) => repository.confirmDataImportApi(...args),
    getDataImportHistoryApi: (...args) => repository.getDataImportHistoryApi(...args),
    getDataImportBatchApi: (...args) => repository.getDataImportBatchApi(...args),
    getImportCompanyLink: (...args) => repository.getImportCompanyLink(...args),
    linkImportCompany: (...args) => repository.linkImportCompany(...args),
    readMemberExport: (...args) => repository.readMemberExport(...args),
    readDataExport: (...args) => repository.readDataExport(...args),
  });
}
