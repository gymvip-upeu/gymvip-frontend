/** Facility port. Parameters/results retain the application contract; transport DTO parsing belongs to data/remote. */
export const FACILITY_OPERATIONS = Object.freeze([
  "getFacilitiesApi",
  "getFacilitiesArchiveApi",
  "restoreFacilityApi",
  "createFacilityApi",
  "updateFacilityApi",
  "updateFacilityStatusApi",
  "getChannelStatusApi"
]);
