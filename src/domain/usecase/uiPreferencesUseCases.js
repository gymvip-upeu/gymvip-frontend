import { assertRepository } from '../repository/contract.js';
import { UI_PREFERENCES_OPERATIONS } from '../repository/uiPreferencesRepository.js';

export function createUiPreferencesUseCases(repository) {
  assertRepository(repository, UI_PREFERENCES_OPERATIONS, 'uiPreferences');
  return Object.freeze({
    readLocalSetting: key => repository.readLocalSetting(key),
    writeLocalSetting: (key, value) => repository.writeLocalSetting(key, value),
    readTabSetting: key => repository.readTabSetting(key),
    writeTabSetting: (key, value) => repository.writeTabSetting(key, value),
    removeTabSetting: key => repository.removeTabSetting(key),
    readHubPreferences: (userId, allowedIds) => repository.readHubPreferences(userId, allowedIds),
    saveHubPreferences: (userId, value, allowedIds) => repository.saveHubPreferences(userId, value, allowedIds),
    readPendingSale(key) {
      const raw = repository.readTabSetting(key);
      return raw ? JSON.parse(raw) : null;
    },
    savePendingSale: (key, attempt) => repository.writeTabSetting(key, JSON.stringify(attempt)),
  });
}
