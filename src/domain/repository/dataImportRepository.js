/** DataImport port. Parameters/results retain the application contract; transport DTO parsing belongs to data/remote. */
export const DATA_IMPORT_OPERATIONS = Object.freeze([
  "importScopeQuery",
  "getDataImportScopesApi",
  "downloadDataImportTemplate",
  "previewDataImportApi",
  "downloadCorrectedDataImportApi",
  "confirmDataImportApi",
  "getDataImportHistoryApi",
  "getDataImportBatchApi",
  "getImportCompanyLink",
  "linkImportCompany",
  "readMemberExport",
  "readDataExport",
]);
