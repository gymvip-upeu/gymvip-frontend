import { httpClient } from './httpClient.js';

async function readResponse(response) {
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.message || 'No se pudo completar la solicitud. Inténtalo nuevamente.');
  return body;
}

export function validateImage(file, limitMb = 5) {
  if (!file || !['image/jpeg', 'image/png'].includes(file.type)) throw new Error('Selecciona una imagen JPG o PNG.');
  if (file.size > limitMb * 1024 * 1024) throw new Error(`La imagen supera ${limitMb} MB. Reduce su tamaño e inténtalo nuevamente.`);
}

export async function uploadAvatar(file, token) {
  validateImage(file, 2);
  const body = new FormData();
  body.append('file', file);
  return readResponse(await httpClient('/api/v1/auth/me/avatar', { method: 'POST', body }, token));
}

export async function uploadCommercialImage(file, token, organizationId) {
  validateImage(file);
  const body = new FormData();
  body.append('file', file);
  const query = organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : '';
  return readResponse(await httpClient(`/api/v1/organization/commercial-profile/media${query}`, { method: 'POST', body }, token));
}

export async function loadProfileImage(path, token, organizationId, signal) {
  if (path?.startsWith('/api/v1/public/media/')) {
    const id = path.split('/').pop();
    path = `/api/v1/organization/commercial-profile/media/${encodeURIComponent(id)}${organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : ''}`;
  }
  const response = await httpClient(path, { signal }, token);
  if (!response.ok) throw new Error('No se pudo cargar la imagen.');
  return URL.createObjectURL(await response.blob());
}

export async function requestEmailChange(payload, token) {
  return readResponse(await httpClient('/api/v1/auth/me/email-change', { method: 'POST', body: JSON.stringify(payload) }, token));
}

export async function confirmEmailChange(challengeId, code, token) {
  return readResponse(await httpClient(`/api/v1/auth/me/email-change/${encodeURIComponent(challengeId)}/confirm`, { method: 'POST', body: JSON.stringify({ code }) }, token));
}
