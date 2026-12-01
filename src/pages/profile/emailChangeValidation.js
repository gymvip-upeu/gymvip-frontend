export function validateNewEmail(rawEmail, currentEmail) {
  const email = rawEmail.trim().toLowerCase();
  if (email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Ingresa una dirección de correo válida.' };
  }
  if (email === currentEmail?.trim().toLowerCase()) {
    return { error: 'El correo coincide con el actual. No hay ningún cambio pendiente.' };
  }
  return { email };
}

export function emailChangeError(failure, confirming) {
  const { status, code } = failure;
  if (status === 429) return 'Espera antes de volver a intentarlo.';
  if (status === 401) return 'Tu sesión caducó. Inicia sesión nuevamente.';
  if (code === 'EMAIL_CHANGE_INVALID_PASSWORD') {
    return 'Revisa tu contraseña actual e inténtalo nuevamente.';
  }
  if (code === 'EMAIL_CHANGE_SAME_ADDRESS') return 'El correo coincide con el actual. No hay ningún cambio pendiente.';
  if (code === 'EMAIL_CHANGE_INVALID_EMAIL') return 'Ingresa una dirección de correo válida.';
  if (code === 'EMAIL_CHANGE_IN_PROGRESS') return 'Ya hay una solicitud en curso. Usa el último código o espera antes de intentarlo nuevamente.';
  if (code === 'EMAIL_CHANGE_DELIVERY_UNKNOWN') return 'El envío sigue sin confirmarse. Revisa el correo nuevo y espera antes de volver a intentarlo.';
  if (code === 'EMAIL_CHANGE_DELIVERY_UNAVAILABLE') return 'No pudimos enviar el código. Se conserva tu correo actual. Inténtalo más tarde.';
  if (code === 'EMAIL_CHANGE_DESTINATION_UNAVAILABLE' || code === 'EMAIL_ALREADY_EXISTS') return 'No se pudo verificar la solicitud. Revisa los datos o usa otro correo.';
  if (confirming && [400, 403, 404, 409, 410, 422].includes(status)) {
    return 'El código no es válido o ya caducó. Revísalo o solicita un nuevo código.';
  }
  if (status >= 400 && status < 500 && status !== 408) {
    return 'No se pudo verificar la solicitud. Revisa los datos o usa otro correo.';
  }
  return confirming
    ? 'No se pudo confirmar el cambio. Si la solicitud llegó a procesarse, inicia sesión con tu nuevo correo.'
    : 'No pudimos confirmar el envío del código. Se conserva tu correo actual. Inténtalo más tarde.';
}
