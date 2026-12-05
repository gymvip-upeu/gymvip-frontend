/** Membership port. Parameters/results retain the application contract; transport DTO parsing belongs to data/remote. */
export const MEMBERSHIP_OPERATIONS = Object.freeze([
  "getPaymentMethods",
  "getMembershipHistory",
  "quoteMembership",
  "createMembershipPaymentLink",
  "getMembershipPaymentLink",
  "getMembershipPaymentConfig",
  "sellMembership"
]);
