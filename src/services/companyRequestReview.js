const day=24*60*60*1000;
const limaDay=new Intl.DateTimeFormat('en',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'});
export function companyRequestReceivedDay(value) {
  if(!value||!Number.isFinite(Date.parse(value)))return '';
  const parts=Object.fromEntries(limaDay.formatToParts(new Date(value)).map(part=>[part.type,part.value]));
  return parts.year+'-'+parts.month+'-'+parts.day;
}
export function initialCompanyVerification(request) {
  const reviewed=Boolean(request.fiscalReviewedAt);
  return { fiscalStatus:reviewed?request.fiscalStatus||'':'',fiscalCondition:reviewed?request.fiscalCondition||'':'',
    verifiedBusinessName:request.verifiedBusinessName||'',representativeEvidence:request.representativeEvidence||'',contactConfirmed:Boolean(request.verifiedContactAt) };
}
const normalized=value=>String(value??'').trim().toLocaleLowerCase('es-PE');
export function matchingAutomaticCheck(checks,ruc,values,now=Date.now()) {
  return checks.find(check=>{
    const age=now-Date.parse(check.checkedAt);
    return check.code==='FOUND'&&check.source==='APIPERUDEV'&&String(check.ruc)===String(ruc)&&age>=0&&age<=day
      &&normalized(check.businessName)===normalized(values.verifiedBusinessName)&&Boolean(check.fiscalStatus)&&Boolean(check.fiscalCondition)
      &&(check.fiscalStatus==='ACTIVO'?'ACTIVO':'OBSERVADO')===values.fiscalStatus&&(check.fiscalCondition==='HABIDO'?'HABIDO':'OBSERVADO')===values.fiscalCondition;
  })??null;
}
export function verificationPayload(values,{ruc,checks=[],manual=null,now=Date.now()}) {
  const payload={...values};
  if(!manual) {
    if(!matchingAutomaticCheck(checks,ruc,values,now))throw new Error('Registra una consulta manual con fuente, fecha y referencia de evidencia, o realiza una consulta automática válida.');
    return payload;
  }
  const time=Date.parse(manual.checkedAt);const reference=String(manual.reference||'').trim();
  if(manual.source!=='SUNAT_MANUAL'||!Number.isFinite(time)||time>now||now-time>day)throw new Error('Indica una consulta manual real de las últimas 24 horas, sin fechas futuras.');
  if(reference.length<8||reference.length>240)throw new Error('La referencia de evidencia debe tener entre 8 y 240 caracteres.');
  if(/^https?:/i.test(reference)) {
    let url;try{url=new URL(reference);}catch{throw new Error('Introduce una referencia de evidencia válida.');}
    if(url.username||url.password||url.search||url.hash)throw new Error('La referencia no debe incluir credenciales ni parámetros privados.');
  }
  return {...payload,fiscalSource:'SUNAT_MANUAL',fiscalCheckedAt:new Date(time).toISOString().replace('.000Z','Z'),fiscalEvidenceReference:reference};
}
export function canApproveCompanyRequest(request) {
  return Boolean(request&&!request.approvedOrganizationId&&request.fiscalReviewedAt&&request.fiscalStatus==='ACTIVO'&&request.fiscalCondition==='HABIDO'
    &&request.verifiedBusinessName?.trim()&&request.representativeEvidence?.trim()&&request.verifiedContactAt&&request.legalAccepted!==false
    &&!['RECHAZADA','ARCHIVADA'].includes(request.status));
}
