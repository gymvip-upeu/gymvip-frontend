/** Runtime boundary for injected ports. A missing capability fails at composition, not after a user's write. */
export function assertRepository(repository, operations, name) {
  if (!repository || operations.some(operation => typeof repository[operation] !== 'function')) throw new TypeError('Repositorio incompleto: ' + name);
  return repository;
}
