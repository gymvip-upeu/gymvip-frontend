/** Invalid application input. Field errors are safe to present; no transport details. */
export class ValidationError extends Error {
  constructor(fields) {
    super('Revisa los campos señalados antes de continuar.');
    this.name = 'ValidationError';
    this.fields = Object.freeze({ ...fields });
  }
}
