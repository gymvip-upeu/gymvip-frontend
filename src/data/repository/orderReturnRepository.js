import { mapReturnDetail } from '../mapper/orderReturnMapper.js';
export function createOrderReturnRepository(remote) { return Object.freeze({ detail: async (order, scope, token, signal) => mapReturnDetail(await remote.detail(order, scope, token, signal), order), close: (...args) => remote.close(...args) }); }
