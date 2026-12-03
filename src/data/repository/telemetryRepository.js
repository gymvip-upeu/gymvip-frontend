import { assertRepository } from '../../domain/repository/contract.js';
import { TELEMETRY_OPERATIONS } from '../../domain/repository/telemetryRepository.js';
export function createTelemetryRepository(adapter) {
 assertRepository(adapter, TELEMETRY_OPERATIONS, 'telemetry');
 return Object.freeze(Object.fromEntries(TELEMETRY_OPERATIONS.map(name => [name, (...args) => adapter[name](...args)])));
}
