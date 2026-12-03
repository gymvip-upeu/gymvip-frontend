import { assertRepository } from '../repository/contract.js';
import { ENTERPRISE_OPS_OPERATIONS } from '../repository/enterpriseOpsRepository.js';


/** Application actions depend only on the enterpriseOps port, never on HTTP or React. */
export function createEnterpriseOpsUseCases(repository) {
  assertRepository(repository, ENTERPRISE_OPS_OPERATIONS, 'enterpriseOps');

  return Object.freeze({
    listHrProfilesApi: (...args) => repository.listHrProfilesApi(...args),
    upsertHrProfileApi: (...args) => repository.upsertHrProfileApi(...args),
    listHrShiftsApi: (...args) => repository.listHrShiftsApi(...args),
    createHrShiftApi: (...args) => repository.createHrShiftApi(...args),
    listBranchInventoryApi: (...args) => repository.listBranchInventoryApi(...args),
    adjustInventoryApi: (...args) => repository.adjustInventoryApi(...args),
    listInventoryMovementsApi: (...args) => repository.listInventoryMovementsApi(...args),
    listAssetsApi: (...args) => repository.listAssetsApi(...args),
    createAssetApi: (...args) => repository.createAssetApi(...args),
    updateAssetStatusApi: (...args) => repository.updateAssetStatusApi(...args),
    listSuppliersApi: (...args) => repository.listSuppliersApi(...args),
    createSupplierApi: (...args) => repository.createSupplierApi(...args),
    listPurchaseOrdersApi: (...args) => repository.listPurchaseOrdersApi(...args),
    createPurchaseOrderApi: (...args) => repository.createPurchaseOrderApi(...args),
    receivePurchaseOrderApi: (...args) => repository.receivePurchaseOrderApi(...args),
    listCashRegistersApi: (...args) => repository.listCashRegistersApi(...args),
    openCashRegisterApi: (...args) => repository.openCashRegisterApi(...args),
    recordCashMovementApi: (...args) => repository.recordCashMovementApi(...args),
    closeCashRegisterApi: (...args) => repository.closeCashRegisterApi(...args),
    listTrainingClassesApi: (...args) => repository.listTrainingClassesApi(...args),
    createTrainingClassApi: (...args) => repository.createTrainingClassApi(...args),
    listTrainingRoutinesApi: (...args) => repository.listTrainingRoutinesApi(...args),
    listTrainingExercisesApi: (...args) => repository.listTrainingExercisesApi(...args),
    createTrainingRoutineApi: (...args) => repository.createTrainingRoutineApi(...args),
    getLoyaltyBalanceApi: (...args) => repository.getLoyaltyBalanceApi(...args),
    toggleLoyaltyOptInApi: (...args) => repository.toggleLoyaltyOptInApi(...args),
    recordLoyaltyPointsApi: (...args) => repository.recordLoyaltyPointsApi(...args),
    listClassReservationsApi: (...args) => repository.listClassReservationsApi(...args),
    listClassNoticesApi: (...args) => repository.listClassNoticesApi(...args),
    listClassTrainersApi: (...args) => repository.listClassTrainersApi(...args),
    listManagedExercisesApi: (...args) => repository.listManagedExercisesApi(...args),
    saveExerciseDraftApi: (...args) => repository.saveExerciseDraftApi(...args),
    publishExerciseApi: (...args) => repository.publishExerciseApi(...args),
  });
}
