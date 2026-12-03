import { assertRepository } from '../repository/contract.js';
import { AUTH_OPERATIONS } from '../repository/authRepository.js';
import { validateLogin } from '../model/validation/authValidator.js';

/** Application actions depend only on the auth port, never on HTTP or React. */
export function createAuthUseCases(repository) {
  assertRepository(repository, AUTH_OPERATIONS, 'auth');
  const { loginApi, verifyMfaLoginApi, logoutApi, getCurrentUserApi } = repository;
async function authenticate(email, password) {
  const errors = validateLogin(email, password);
  if (errors.length > 0) {
    throw new Error(errors.join(' '));
  }
  return await loginApi(email, password);
}

async function verifyMfaChallenge(challengeToken, code) {
  if (!challengeToken || !String(code || '').trim()) {
    throw new Error('Ingrese el código de verificación MFA.');
  }
  return await verifyMfaLoginApi(challengeToken, String(code).trim());
}

async function signOut(token) {
  return await logoutApi(token);
}

async function verifySession(token) {
  return await getCurrentUserApi(token);
}
  return Object.freeze({
    loginApi: (...args) => repository.loginApi(...args),
    verifyMfaLoginApi: (...args) => repository.verifyMfaLoginApi(...args),
    logoutApi: (...args) => repository.logoutApi(...args),
    getCurrentUserApi: (...args) => repository.getCurrentUserApi(...args),
    updateCurrentUserApi: (...args) => repository.updateCurrentUserApi(...args),
    authenticate,
    verifyMfaChallenge,
    signOut,
    verifySession,
  });
}
