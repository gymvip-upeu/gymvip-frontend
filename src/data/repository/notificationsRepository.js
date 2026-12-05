import { assertRepository } from '../../domain/repository/contract.js';
import { NOTIFICATIONS_OPERATIONS } from '../../domain/repository/notificationsRepository.js';
export function createNotificationsRepository(adapter) {
 assertRepository(adapter, NOTIFICATIONS_OPERATIONS, 'notifications');
 return Object.freeze(Object.fromEntries(NOTIFICATIONS_OPERATIONS.map(name => [name, (...args) => adapter[name](...args)])));
}
