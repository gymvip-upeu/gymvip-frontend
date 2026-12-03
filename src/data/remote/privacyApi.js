import { httpClient } from './httpClient.js';

export async function listPrivacyRequests(token, {status='',page=0,signal}={}) {
  const params=new URLSearchParams({page:String(page),size:'20'});
  if(status) params.set('status',status);
  const response=await httpClient(`/api/v1/platform/privacy-requests?${params}`,{signal},token);
  if(!response.ok) throw new Error('No se pudo cargar la bandeja. Vuelve a intentar.');
  return response.json();
}
export async function reviewPrivacyRequest(token,id,body) {
  const response=await httpClient(`/api/v1/platform/privacy-requests/${encodeURIComponent(id)}`,{method:'PATCH',body:JSON.stringify(body)},token);
  if(!response.ok) throw new Error(response.status===409 ? 'La solicitud cambió. Actualiza la bandeja antes de continuar.' : 'No se pudo guardar. Revisa la verificación, la respuesta y el estado elegido.');
}
