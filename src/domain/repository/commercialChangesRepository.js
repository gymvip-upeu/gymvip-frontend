/** CommercialChanges port. Parameters/results retain the application contract; transport DTO parsing belongs to data/remote. */
export const COMMERCIAL_CHANGES_OPERATIONS = Object.freeze([
  "listCommercialChanges",
  "proposeCommercialChange",
  "acceptCommercialChange",
  "questionCommercialChange",
  "reconcileMembershipFee",
  "recordMembershipRefund",
  "listCommercialNotices"
]);
