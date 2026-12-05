import { useApplicationServices } from '../contexts/ApplicationContext.jsx';
// ==============================================================================
// GYM VIP — Hook de Gestión de Catálogo de Planes (HU-06)
// ==============================================================================

import { useState, useEffect, useCallback, useRef } from 'react';


export function usePlans(token, organizationId, enabled = true) {
  const { fetchPlans, togglePlanStatus } = useApplicationServices().plan;

  const sequence = useRef(0);
  const [plans, setPlans] = useState([]);
  const [filterStatus, setFilterStatus] = useState('ACTIVO');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successToast, setSuccessToast] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadPlans = useCallback(async (status = filterStatus) => {
    const request = ++sequence.current;
    if (!enabled) { setPlans([]); setLoading(false); return; }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPlans(status, token, organizationId);
      if (request === sequence.current) setPlans(data);
    } catch (err) {
      if (request === sequence.current) setError(err.message);
    } finally {
      if (request === sequence.current) setLoading(false);
    }
  }, [filterStatus, token, organizationId, enabled]);

  useEffect(() => {
    setPlans([]);
    setSuccessToast(null);
    loadPlans(filterStatus);
    return () => { sequence.current += 1; };
  }, [filterStatus, loadPlans]);

  const changePlanStatus = async (plan) => {
    if (!plan) return;
    setUpdatingStatus(true);
    try {
      await togglePlanStatus(plan.id, plan.status, token, organizationId);
      const nextStatus = plan.status === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
      setSuccessToast(`Plan "${plan.name}" ahora está ${nextStatus}.`);
      loadPlans(filterStatus);
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingStatus(false);
    }
  };

  return {
    plans,
    filterStatus,
    setFilterStatus,
    loading,
    error,
    setError,
    successToast,
    setSuccessToast,
    updatingStatus,
    loadPlans,
    changePlanStatus,
  };
}

export default usePlans;
