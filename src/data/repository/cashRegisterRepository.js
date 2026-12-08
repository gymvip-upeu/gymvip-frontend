import { mapCashList, mapCashDetail } from '../mapper/cashRegisterMapper.js';
export function createCashRegisterRepository(remote) {
  return Object.freeze({
    list: async (scope, token, signal) => mapCashList(await remote.list(scope, token, signal), scope),
    detail: async (id, scope, token, signal) => {
      const result = mapCashDetail(await remote.detail(id, scope, token, signal), scope);
      if (result.register.id !== id) throw new Error('La respuesta pertenece a otra caja. Actualiza la selección.');
      return result;
    },
    execute: (...args) => remote.execute(...args),
    export: (...args) => remote.exportCash(...args),
  });
}
