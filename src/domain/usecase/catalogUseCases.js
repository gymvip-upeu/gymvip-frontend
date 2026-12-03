import { assertRepository } from '../repository/contract.js';
import { CATALOG_OPERATIONS } from '../repository/catalogRepository.js';
import { validateSupplement, validatePromotion } from '../model/catalog.js';
import { ValidationError } from '../error/ValidationError.js';


/** Application actions depend only on the catalog port, never on HTTP or React. */
export function createCatalogUseCases(repository) {
  assertRepository(repository, CATALOG_OPERATIONS, 'catalog');

  async function saveSupplement(item, data, photos, token, branchId = '') {
    const errors = validateSupplement(data, photos);
    if (Object.keys(errors).length) throw new ValidationError(errors);
    return repository.saveSupplement(item, data, photos, token, branchId);
  }

  async function savePromotion(item, data, token, referencePrice) {
    const errors = validatePromotion(data, referencePrice);
    if (Object.keys(errors).length) throw new ValidationError(errors);
    return repository.savePromotion(item, data, token);
  }

  return Object.freeze({
    listSupplements: (...args) => repository.listSupplements(...args),
    listCatalogProducts: (...args) => repository.listCatalogProducts(...args),
    getSupplement: (...args) => repository.getSupplement(...args),
    supplementHistory: (...args) => repository.supplementHistory(...args),
    updateSupplementState: (...args) => repository.updateSupplementState(...args),
    saveSupplement,
    listPromotions: (...args) => repository.listPromotions(...args),
    getPromotion: (...args) => repository.getPromotion(...args),
    promotionHistory: (...args) => repository.promotionHistory(...args),
    savePromotion,
    getCatalogImage: (...args) => repository.getCatalogImage(...args),
    deactivatePromotion: (...args) => repository.deactivatePromotion(...args),
  });
}
