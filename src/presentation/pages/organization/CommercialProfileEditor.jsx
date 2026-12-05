import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, Divider, LinearProgress, Stack, Switch, Tab, Tabs, TextField, Typography } from '@mui/material';

import ProfileImage from '../profile/ProfileImage.jsx';
import { WEEK, emptyService, moveItem, safeMediaUrl } from '../../../domain/model/commercialProfile.js';

const fields = { fullWidth: true, size: 'small' };
const sections = ['Presentación', 'Servicios', 'Fotos', 'Horarios', 'Contacto'];

export function CommercialPreview({ form, token }) {
  return <Stack spacing={2.5}>
    {form.gallery[0] && <ProfileImage src={form.gallery[0]} token={token} organizationId={form.organizationId} alt="Foto principal del gimnasio" sx={{ width: '100%', aspectRatio: '16 / 10', objectFit: 'cover', borderRadius: 2 }} />}
    <Box>
      <Typography variant="h5" fontWeight={750} sx={{ overflowWrap: 'anywhere' }}>{form.headline || 'Nombre de tu gimnasio'}</Typography>
      {form.tagline && <Typography color="primary.main" mt={1}>{form.tagline}</Typography>}
      {form.aboutText && <Typography color="text.secondary" mt={2} sx={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{form.aboutText}</Typography>}
    </Box>
    {!!form.services.length && <Box><Typography variant="h6" mb={2}>Nuestros servicios</Typography><Stack spacing={3}>
      {form.services.map((service, index) => <Box key={index}>
        {safeMediaUrl(service.imageUrl) && <ProfileImage src={service.imageUrl} token={token} organizationId={form.organizationId} alt={service.title || 'Foto del servicio'} sx={{ width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', borderRadius: 2, mb: 1 }} />}
        <Typography fontWeight={700}>{service.title || 'Servicio sin título'}</Typography>
        {service.description && <Typography color="text.secondary" sx={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{service.description}</Typography>}
        {safeMediaUrl(service.videoUrl)?.startsWith('https:') && <Button size="small" component="a" href={safeMediaUrl(service.videoUrl)} target="_blank" rel="noopener noreferrer">Ver video de referencia</Button>}
      </Box>)}
    </Stack></Box>}
    {form.gallery.length > 1 && <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
      {form.gallery.slice(1).map((photo, index) => <ProfileImage key={`${photo}-${index}`} src={photo} token={token} organizationId={form.organizationId} alt={`Instalaciones del gimnasio ${index + 2}`} sx={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: 2 }} />)}
    </Box>}
    <Box><Typography variant="h6" mb={1.5}>Horario de atención</Typography>
      {WEEK.map(([day, label]) => <Stack key={day} direction="row" justifyContent="space-between" gap={2} mb={1}>
        <Typography color="text.secondary">{label}</Typography>
        <Typography textAlign="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{form.hours[day].closed ? 'Cerrado' : form.hours[day].unrecognized || form.hours[day].intervals.map(({ open, close }) => `${open} – ${close}`).join(' / ') || 'Por definir'}</Typography>
      </Stack>)}
    </Box>
    {[form.locationReference, form.contactWhatsapp, form.instagramHandle, form.websiteUrl].filter(Boolean).map((value, index) => <Typography key={index} color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{value}</Typography>)}
  </Stack>;
}

export default function CommercialProfileEditor({ form, setForm, token, disabled, onError, onPreview, onSave }) {
  const { uploadCommercialImage } = useApplicationServices().profileMedia;

  const [section, setSection] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [photoUrl, setPhotoUrl] = useState('');
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const patch = (values) => { setForm(current => ({ ...current, ...values })); setDirty(true); };
  const patchService = (index, values) => patch({ services: form.services.map((service, position) => position === index ? { ...service, ...values } : service) });
  const patchDay = (day, values) => patch({ hours: { ...form.hours, [day]: { ...form.hours[day], ...values, unrecognized: undefined } } });
  const blocked = disabled || uploading;
  const save = async status => { if (await onSave(status)) setDirty(false); };

  const uploadImages = async (files, serviceIndex = null) => {
    if (!files?.length || blocked) return;
    if (serviceIndex === null && form.gallery.length + files.length > 8) { onError('Puedes añadir hasta 8 fotos. Selecciona menos imágenes o elimina alguna.'); return; }
    setUploading(true); onError('');
    const uploaded = [];
    try {
      for (const file of Array.from(files)) {
        const result = await uploadCommercialImage(file, token, form.organizationId);
        if (!safeMediaUrl(result?.url)) throw new Error('El servidor no devolvió un enlace válido para la imagen.');
        uploaded.push(result.url);
      }
    } catch (error) { onError(error.message || 'No se pudo subir la imagen. Inténtalo nuevamente.'); }
    finally {
      if (uploaded.length) {
        setForm(current => String(current.organizationId) !== String(form.organizationId) ? current : serviceIndex === null
          ? { ...current, gallery: [...current.gallery, ...uploaded] }
          : { ...current, services: current.services.map((service, index) => index === serviceIndex ? { ...service, imageUrl: uploaded[0] } : service) });
        setDirty(true);
      }
      setUploading(false);
    }
  };

  return <Box sx={{ bgcolor: 'background.paper', borderRadius: 3, p: { xs: 2, sm: 3 }, minWidth: 0 }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5} justifyContent="space-between" alignItems={{ sm: 'center' }} mb={2}>
      <Typography variant="h6">Tu ficha pública</Typography>
      <Chip variant="outlined" size="small" color={form.publishStatus === 'PUBLICADO' ? 'success' : 'warning'} label={form.hasPublishedVersion && form.publishStatus === 'BORRADOR' ? 'Borrador · versión publicada visible' : form.publishStatus === 'PUBLICADO' ? 'Publicado' : 'Borrador'} />
    </Stack>
    {dirty && <Typography variant="caption" color="text.secondary" display="block" mb={1}>Cambios sin guardar</Typography>}
    <Tabs value={section} onChange={(_, value) => setSection(value)} variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile aria-label="Secciones del perfil comercial" sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}>
      {sections.map((label, index) => <Tab key={label} label={label} id={`commercial-tab-${index}`} aria-controls={`commercial-panel-${index}`} sx={{ minWidth: 0, px: 2 }} />)}
    </Tabs>
    {uploading && <LinearProgress aria-label="Subiendo imágenes" sx={{ mb: 2 }} />}
    <Box role="tabpanel" id={`commercial-panel-${section}`} aria-labelledby={`commercial-tab-${section}`}>
      <Box component="fieldset" disabled={blocked} sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
        {section === 0 && <Stack spacing={3}>
          <Box><Typography variant="h6">La primera impresión de tu gimnasio</Typography><Typography variant="body2" color="text.secondary" mt={0.75}>Cuenta qué lo hace especial y qué encontrarán al visitarte.</Typography></Box>
          <TextField {...fields} label="Nombre o titular comercial" required value={form.headline} onChange={event => patch({ headline: event.target.value })} slotProps={{ htmlInput: { maxLength: 180 } }} />
          <TextField {...fields} label="Una frase que te represente" helperText="Una propuesta breve para tus futuros socios." value={form.tagline} onChange={event => patch({ tagline: event.target.value })} slotProps={{ htmlInput: { maxLength: 240 } }} />
          <TextField {...fields} label="Acerca del gimnasio" multiline minRows={5} value={form.aboutText} onChange={event => patch({ aboutText: event.target.value })} slotProps={{ htmlInput: { maxLength: 10000 } }} />
          <TextField {...fields} label="Dirección de tu ficha pública" helperText="Minúsculas, números y guiones. Ejemplo: gym-vip-centro." value={form.slug} onChange={event => patch({ slug: event.target.value })} slotProps={{ htmlInput: { maxLength: 120 } }} />
        </Stack>}

        {section === 1 && <Stack spacing={3}>
          <Box><Typography variant="h6">Servicios que ofreces</Typography><Typography variant="body2" color="text.secondary" mt={0.75}>Cada servicio puede tener una descripción, foto y video de referencia.</Typography></Box>
          {!form.services.length && <Typography color="text.secondary" sx={{ py: 3 }}>Añade tu primer servicio para mostrar lo que pueden entrenar contigo.</Typography>}
          {form.services.map((service, index) => <Box key={index} sx={{ pt: index ? 3 : 0, borderTop: index ? 1 : 0, borderColor: 'divider' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} mb={2}>
              <Typography variant="subtitle1" fontWeight={700}>{service.title || 'Nuevo servicio'}</Typography>
              <Button color="error" size="small" aria-label={`Eliminar servicio ${service.title || index + 1}`} onClick={() => patch({ services: form.services.filter((_, position) => position !== index) })}>Eliminar</Button>
            </Stack>
            <Stack spacing={2.5}>
              <TextField {...fields} label="Título del servicio" required value={service.title} onChange={event => patchService(index, { title: event.target.value })} slotProps={{ htmlInput: { maxLength: 120 } }} />
              <TextField {...fields} label="Descripción" multiline minRows={3} value={service.description} onChange={event => patchService(index, { description: event.target.value })} slotProps={{ htmlInput: { maxLength: 1000 } }} />
              {service.imageUrl && <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} alignItems="flex-start"><ProfileImage src={service.imageUrl} token={token} organizationId={form.organizationId} alt={service.title || 'Foto del servicio'} sx={{ width: { xs: '100%', sm: 180 }, aspectRatio: '16 / 10', objectFit: 'cover', borderRadius: 2 }} /><Button size="small" color="error" onClick={() => patchService(index, { imageUrl: '' })}>Quitar foto</Button></Stack>}
              <Button component="label" variant="outlined" sx={{ alignSelf: 'flex-start' }}>{service.imageUrl ? 'Cambiar foto' : 'Subir foto del servicio'}<input hidden type="file" accept="image/jpeg,image/png" onChange={event => { uploadImages(event.target.files, index); event.target.value = ''; }} /></Button>
              <Typography variant="caption" color="text.secondary">JPG o PNG · Hasta 5 MB</Typography>
              <TextField {...fields} label="Enlace de imagen (opcional)" placeholder="https://…" value={service.imageUrl} onChange={event => patchService(index, { imageUrl: event.target.value })} />
              <TextField {...fields} label="Video de referencia (opcional)" placeholder="https://…" helperText="Un enlace HTTPS al video. Se abrirá en una nueva pestaña." value={service.videoUrl} onChange={event => patchService(index, { videoUrl: event.target.value })} />
            </Stack>
          </Box>)}
          <Button variant="outlined" disabled={form.services.length >= 30} sx={{ alignSelf: 'flex-start' }} onClick={() => patch({ services: [...form.services, emptyService()] })}>Añadir servicio</Button>
        </Stack>}

        {section === 2 && <Stack spacing={3}>
          <Box><Typography variant="h6">Fotos de tu gimnasio</Typography><Typography variant="body2" color="text.secondary" mt={0.75}>La primera foto será la portada. Sube varias imágenes, cambia el orden o elimina las que ya no necesites.</Typography></Box>
          <Stack direction={{ xs: 'column', sm: 'row' }} gap={2} alignItems={{ sm: 'center' }}><Button component="label" variant="outlined">Subir fotos<input hidden multiple type="file" accept="image/jpeg,image/png" onChange={event => { uploadImages(event.target.files); event.target.value = ''; }} /></Button><Typography variant="caption" color="text.secondary">JPG o PNG · Hasta 5 MB por imagen</Typography></Stack>
          {!form.gallery.length && <Typography color="text.secondary" sx={{ py: 3 }}>Muestra tus instalaciones, equipos y espacios de entrenamiento.</Typography>}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 3 }}>
            {form.gallery.map((photo, index) => <Box key={`${photo}-${index}`} sx={{ minWidth: 0 }}>
              <ProfileImage src={photo} token={token} organizationId={form.organizationId} alt={`Foto del gimnasio ${index + 1}`} sx={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: 2, mb: 1 }} />
              <Typography variant="body2" fontWeight={600} mb={0.5}>{index === 0 ? 'Portada' : `Foto ${index + 1}`}</Typography>
              <Stack direction="row" gap={0.5} flexWrap="wrap">
                <Button size="small" disabled={index === 0} aria-label={`Mover foto ${index + 1} antes`} onClick={() => patch({ gallery: moveItem(form.gallery, index, -1) })}>Antes</Button>
                <Button size="small" disabled={index === form.gallery.length - 1} aria-label={`Mover foto ${index + 1} después`} onClick={() => patch({ gallery: moveItem(form.gallery, index, 1) })}>Después</Button>
                <Button size="small" color="error" aria-label={`Eliminar foto ${index + 1}`} onClick={() => patch({ gallery: form.gallery.filter((_, position) => position !== index) })}>Eliminar</Button>
              </Stack>
            </Box>)}
          </Box>
          <Divider />
          <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5} alignItems="flex-start"><TextField {...fields} type="url" label="Añadir una foto por enlace HTTPS" value={photoUrl} onChange={event => setPhotoUrl(event.target.value)} /><Button variant="outlined" sx={{ flexShrink: 0 }} disabled={!photoUrl.trim()} onClick={() => { const url = safeMediaUrl(photoUrl); if (!url) { onError('Usa un enlace HTTPS válido para la foto.'); return; } patch({ gallery: [...form.gallery, url] }); setPhotoUrl(''); }}>Añadir enlace</Button></Stack>
        </Stack>}

        {section === 3 && <Stack spacing={3}>
          <Box><Typography variant="h6">Horario de atención</Typography><Typography variant="body2" color="text.secondary" mt={0.75}>Activa los días que atiendes y añade intervalos cuando cierras durante parte de la jornada.</Typography></Box>
          {WEEK.map(([day, label], dayIndex) => <Box key={day} sx={{ pt: dayIndex ? 2.5 : 0, borderTop: dayIndex ? 1 : 0, borderColor: 'divider' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" gap={2} mb={form.hours[day].closed ? 0 : 2}>
              <Typography variant="subtitle1" fontWeight={650}>{label}</Typography>
              <Stack direction="row" alignItems="center"><Typography variant="body2" color="text.secondary">{form.hours[day].closed ? 'Cerrado' : 'Abierto'}</Typography><Switch checked={!form.hours[day].closed} slotProps={{ input: { 'aria-label': `Abierto el ${label.toLowerCase()}` } }} onChange={(_, checked) => patchDay(day, { closed: !checked, intervals: form.hours[day].intervals.length ? form.hours[day].intervals : [{ open: '06:00', close: '22:00' }] })} /></Stack>
            </Stack>
            {!form.hours[day].closed && <Stack spacing={2}>
              {form.hours[day].unrecognized && <Alert severity="warning">Horario anterior: {form.hours[day].unrecognized}. Añade los intervalos para actualizarlo.</Alert>}
              {form.hours[day].intervals.map((interval, index) => <Stack key={index} direction={{ xs: 'column', sm: 'row' }} gap={1.5} alignItems={{ sm: 'center' }}>
                {['open', 'close'].map(key => <TextField key={key} {...fields} type="time" label={`${key === 'open' ? 'Apertura' : 'Cierre'} · ${label}`} value={interval[key]} slotProps={{ inputLabel: { shrink: true } }} onChange={event => patchDay(day, { intervals: form.hours[day].intervals.map((value, position) => position === index ? { ...value, [key]: event.target.value } : value) })} />)}
                <Button size="small" color="error" sx={{ flexShrink: 0, alignSelf: { xs: 'flex-end', sm: 'center' } }} aria-label={`Quitar intervalo ${index + 1} de ${label}`} onClick={() => patchDay(day, { intervals: form.hours[day].intervals.filter((_, position) => position !== index) })}>Quitar</Button>
              </Stack>)}
              <Button size="small" variant="outlined" sx={{ alignSelf: 'flex-start' }} onClick={() => patchDay(day, { intervals: [...form.hours[day].intervals, { open: '', close: '' }] })}>Añadir intervalo</Button>
            </Stack>}
          </Box>)}
        </Stack>}

        {section === 4 && <Stack spacing={3}>
          <Box><Typography variant="h6">Cómo encontrarte y contactarte</Typography><Typography variant="body2" color="text.secondary" mt={0.75}>Estos datos serán visibles para tus socios y visitantes.</Typography></Box>
          <TextField {...fields} label="Referencia de ubicación" multiline minRows={3} helperText="Indica la dirección o una referencia útil para llegar al gimnasio (hasta 600 caracteres)." value={form.locationReference} onChange={event => patch({ locationReference: event.target.value })} slotProps={{ htmlInput: { maxLength: 600 } }} />
          <TextField {...fields} label="WhatsApp comercial" placeholder="+51 999 888 777" value={form.contactWhatsapp} onChange={event => patch({ contactWhatsapp: event.target.value })} />
          <TextField {...fields} label="Instagram" placeholder="@tu_gimnasio" value={form.instagramHandle} onChange={event => patch({ instagramHandle: event.target.value })} />
          <TextField {...fields} label="Sitio web" type="url" placeholder="https://…" value={form.websiteUrl} onChange={event => patch({ websiteUrl: event.target.value })} />
        </Stack>}
      </Box>
    </Box>
    <Divider sx={{ my: 3 }} />
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
      <Button disabled={blocked} onClick={onPreview}>Vista previa</Button>
      <Button variant="outlined" disabled={blocked} onClick={() => save('BORRADOR')}>Guardar borrador</Button>
      <Button variant="contained" disabled={blocked} onClick={() => save('PUBLICADO')}>{disabled ? 'Cargando…' : 'Publicar cambios'}</Button>
    </Stack>
  </Box>;
}
