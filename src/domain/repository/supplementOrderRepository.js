/** SupplementOrder port. Parameters/results retain the application contract; transport DTO parsing belongs to data/remote. */
export const SUPPLEMENT_ORDER_OPERATIONS = Object.freeze([
  "createPosOrderApi",
  "listAdminOrdersApi",
  "getAdminOrderApi",
  "getAdminOrderPaymentLinkApi",
  "approveOrderPaymentApi",
  "rejectOrderPaymentApi",
  "markOrderReadyForPickupApi",
  "inspectPickupTokenApi",
  "deliverOrderByTokenApi",
  "cleanupExpiredReservationsApi"
]);
