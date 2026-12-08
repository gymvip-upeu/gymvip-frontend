import { assertRepository } from '../repository/contract.js';
import { PLAN_OPERATIONS } from '../repository/planRepository.js';
import { validatePlanInputs } from '../model/validation/planValidator.js';
import { planAccessTermsPayload, requireSavedPlanTerms } from '../model/planAccessTerms.js';

/** Application actions depend only on the plan port, never on HTTP or React. */
export function createPlanUseCases(repository) {
  assertRepository(repository, PLAN_OPERATIONS, 'plan');
  const { listPlansApi, getPlanByIdApi, createPlanApi, updatePlanApi, setPlanStatusApi } = repository;
async function fetchPlans(status = null, token = null, organizationId = null) {
  return await listPlansApi(status, token, organizationId);
}

async function fetchPlanById(id, token = null) {
  return await getPlanByIdApi(id, token);
}

async function createNewPlan(planData, token = null, organizationId = null) {
  const errors = validatePlanInputs(planData.name, planData.durationDays, planData.pricePen);
  if (errors.length > 0) {
    throw new Error(errors.join(' '));
  }

  const payload = {
    name: planData.name.trim(),
    conditions: planData.conditions?.trim() || '',
    description: planData.description ? planData.description.trim() : '',
    durationDays: Number(planData.durationDays),
    pricePen: parseFloat(planData.pricePen),
    benefits: planData.benefits ? planData.benefits.trim() : '',
    ...(planData.accessTerms !== undefined ? { accessTerms: planAccessTermsPayload(planData.accessTerms) } : {}),
  };

  const result = await createPlanApi(payload, token, organizationId);
  return payload.accessTerms ? requireSavedPlanTerms(result, payload.accessTerms) : result;
}

async function updateExistingPlan(id, planData, token = null, organizationId = null) {
  const errors = validatePlanInputs(planData.name, planData.durationDays, planData.pricePen);
  if (errors.length > 0) {
    throw new Error(errors.join(' '));
  }
  if (planData.accessTerms !== undefined && (!Number.isSafeInteger(planData.expectedVersion) || planData.expectedVersion < 1)) {
    throw new Error('Actualiza la versión del plan antes de cambiar sus condiciones.');
  }

  const payload = {
    name: planData.name.trim(),
    conditions: planData.conditions?.trim() || '',

    description: planData.description ? planData.description.trim() : '',
    durationDays: Number(planData.durationDays),
    pricePen: parseFloat(planData.pricePen),
    benefits: planData.benefits ? planData.benefits.trim() : '',
    ...(planData.accessTerms !== undefined ? { accessTerms: planAccessTermsPayload(planData.accessTerms), expectedVersion: planData.expectedVersion } : {}),
  };

  const result = await updatePlanApi(id, payload, token, organizationId);
  return payload.accessTerms ? requireSavedPlanTerms(result, payload.accessTerms) : result;
}

async function togglePlanStatus(id, currentStatus, token = null, organizationId = null) {
  const nextStatus = currentStatus === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
  return await setPlanStatusApi(id, nextStatus, token, organizationId);
}
  return Object.freeze({
    listPlansApi: (...args) => repository.listPlansApi(...args),
    getPlanByIdApi: (...args) => repository.getPlanByIdApi(...args),
    createPlanApi: (...args) => repository.createPlanApi(...args),
    updatePlanApi: (...args) => repository.updatePlanApi(...args),
    setPlanStatusApi: (...args) => repository.setPlanStatusApi(...args),
    fetchPlans,
    fetchPlanById,
    createNewPlan,
    updateExistingPlan,
    togglePlanStatus,
  });
}
