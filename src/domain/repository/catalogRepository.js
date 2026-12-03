/** Catalog port. Parameters/results retain the application contract; transport DTO parsing belongs to data/remote. */
export const CATALOG_OPERATIONS = Object.freeze([
  "listSupplements",
  "listCatalogProducts",
  "getSupplement",
  "supplementHistory",
  "updateSupplementState",
  "saveSupplement",
  "listPromotions",
  "getPromotion",
  "promotionHistory",
  "savePromotion",
  "getCatalogImage",
  "deactivatePromotion"
]);
