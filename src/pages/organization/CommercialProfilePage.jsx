import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  LinearProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useAuth } from '../../contexts/AuthContext';
import {
  getCommercialProfileApi,
  listGymReviewsApi,
  replyGymReviewApi,
  saveCommercialProfileApi,
} from '../../api/saasPlatformApi';

import CommercialProfileEditor, { CommercialPreview } from './CommercialProfileEditor';
import { readServices, readSchedule, readJson, serializeSchedule, validateCommercialProfile } from './commercialProfileModel';

export default function CommercialProfilePage({ scope = {}, onNavigate }) {
  const { token, user } = useAuth();
  const isPlatform = user?.roles?.some(role => String(role).replace(/^ROLE_/, '').toUpperCase() === 'SUPER_ADMIN');
  const organizationId = scope.organizationId || (isPlatform ? '' : user?.organizationId) || '';
  const contextReady = !isPlatform || Boolean(organizationId);
  const [form, setForm] = useState({
    organizationId,
    slug: '',
    headline: '',
    tagline: '',
    aboutText: '',
    services: [],
    hours: readSchedule(null),
    gallery: [],
    locationReference: '',
    referencePlansJson: '[]',
    contactWhatsapp: '',
    instagramHandle: '',
    websiteUrl: '',
    publishStatus: 'BORRADOR',
    hasPublishedVersion: false,
  });
  const [reviews, setReviews] = useState([]);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const loadSequence = useRef(0);

  const loadProfileAndReviews = useCallback(async () => {
    const sequence = ++loadSequence.current;
    if (!token || !contextReady) { setLoading(false); return; }
    setLoading(true);
    setLoaded(false);
    setError('');
    setReviewError('');
    setReviews([]);
    setPreview(false);
    try {
      const profile = await getCommercialProfileApi(token, organizationId);
      if (sequence !== loadSequence.current) return;
      if (organizationId && String(profile.organizationId) !== String(organizationId)) throw new Error('La respuesta no corresponde a la empresa seleccionada.');
      setForm({
        organizationId: profile.organizationId || organizationId,
        slug: profile.slug || '',
        headline: profile.headline || '',
        tagline: profile.tagline || '',
        aboutText: profile.aboutText || '',
        services: readServices(profile.servicesJson, profile.amenitiesJson),
        hours: readSchedule(profile.scheduleJson),
        gallery: Array.isArray(readJson(profile.galleryUrlsJson, [])) ? readJson(profile.galleryUrlsJson, []).filter(url => typeof url === 'string') : [],
        locationReference: profile.locationReference || '',
        referencePlansJson: profile.referencePlansJson || '[]',
        contactWhatsapp: profile.contactWhatsapp || '',
        instagramHandle: profile.instagramHandle || '',
        websiteUrl: profile.websiteUrl || '',
        publishStatus: profile.publishStatus || 'BORRADOR',
        hasPublishedVersion: Boolean(profile.hasPublishedVersion || profile.publishStatus === 'PUBLICADO'),
      });
      setLoaded(true);
      if (profile.organizationId) {
        try {
          const rev = await listGymReviewsApi(profile.organizationId);
          if (sequence === loadSequence.current) setReviews(Array.isArray(rev) ? rev : []);
        } catch {
          if (sequence === loadSequence.current) setReviewError('No se pudieron cargar las reseñas.');
        }
      }
    } catch (err) {
      if (sequence === loadSequence.current) setError(err.message || 'No se pudo cargar el perfil comercial.');
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  }, [token, organizationId, contextReady]);

  useEffect(() => {
    loadProfileAndReviews();
    return () => { loadSequence.current += 1; };
  }, [loadProfileAndReviews]);

  const handleSave = async (publishStatus) => {
    if (!loaded || saving || !contextReady) return;
    const validation = validateCommercialProfile(form);
    if (validation) { setError(validation); return; }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const { services, gallery, hours, organizationId: loadedOrganizationId, hasPublishedVersion, ...data } = form;
      const saved = await saveCommercialProfileApi(token, {
        ...data,
        organizationId: organizationId || loadedOrganizationId || undefined,
        publishStatus,
        amenitiesJson: JSON.stringify(services.map(service => service.title.trim())),
        servicesJson: JSON.stringify(services.map(service => Object.fromEntries(Object.entries(service).map(([key, value]) => [key, value.trim()])))),
        galleryUrlsJson: JSON.stringify(gallery),
        scheduleJson: serializeSchedule(hours),
      }, organizationId);
      setForm((current) => ({ ...current, slug: saved.slug, publishStatus: saved.publishStatus, hasPublishedVersion: Boolean(saved.hasPublishedVersion) }));
      setNotice(publishStatus === 'PUBLICADO' ? 'Ficha publicada.' : hasPublishedVersion ? 'Borrador guardado. La ficha publicada sigue visible.' : 'Ficha guardada como borrador.');
      return true;
    } catch (err) {
      setError(err.message || 'Error al guardar el perfil comercial.');
    } finally {
      setSaving(false);
    }
  };

  const handleReplyReview = async (reviewId) => {
    const text = (replyDrafts[reviewId] || '').trim();
    if (!text || !loaded || !contextReady) return;
    setError('');
    try {
      await replyGymReviewApi(token, form.organizationId, reviewId, text);
      setNotice('Respuesta oficial publicada en la reseña.');
      setReviews(current => current.map(review => review.id === reviewId ? { ...review, gymReply: text } : review));
    } catch (err) {
      setError(err.message || 'No se pudo responder a la reseña.');
    }
  };

  if (!contextReady) return <Alert severity="info" action={<Button onClick={() => onNavigate?.('platformDashboard')}>Elegir empresa</Button>}>Selecciona una empresa para consultar y editar su ficha pública.</Alert>;

  return (
    <Box sx={{ p: { xs: 1.5, md: 3 } }}>
      <Typography variant="h4" mb={1}>Perfil comercial</Typography>
      <Typography variant="body2" color="text.secondary" mb={3}>
        Edita los datos que verán socios y visitantes al explorar tu gimnasio.
      </Typography>

      {loading && <LinearProgress sx={{ mb: 2 }} />}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }}>{notice}</Alert>}

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <CommercialProfileEditor key={form.organizationId} form={form} setForm={setForm} token={token} disabled={!loaded || saving || loading} onError={setError} onPreview={() => setPreview(true)} onSave={handleSave} />
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}>
          <Card>
            <CardContent>
              <Typography variant="h6" mb={1}>Reseñas Verificadas de Socios ({reviews.length})</Typography>
              <Typography variant="caption" color="text.secondary">
                Solo socios con vínculo real pueden publicar reseñas; las sedes pueden responder de forma transparente.
              </Typography>
              <Divider sx={{ my: 2 }} />
              {reviewError && <Alert severity="warning">{reviewError}</Alert>}
              <Stack spacing={2}>
                {reviews.map((r) => (
                  <Box key={r.id} sx={{ p: 1.5, borderRadius: 2, bgcolor: 'background.default' }}>
                    <Stack direction="row" justifyContent="space-between" mb={0.5}>
                      <Chip label={`${r.ratingOverall}/5`} size="small" color="primary" />
                      <Chip label="Socio verificado" size="small" variant="outlined" />
                    </Stack>
                    <Typography variant="body2" mb={1}>{r.comment}</Typography>
                    {r.gymReply ? (
                      <Alert severity="info">Respuesta oficial: {r.gymReply}</Alert>
                    ) : (
                      <Stack direction="row" spacing={1}>
                        <TextField
                          size="small"
                          fullWidth
                          placeholder="Responder oficialmente..."
                          value={replyDrafts[r.id] || ''}
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))}
                        />
                        <Button size="small" variant="outlined" onClick={() => handleReplyReview(r.id)}>Responder</Button>
                      </Stack>
                    )}
                  </Box>
                ))}
                {!reviews.length && !reviewError && (
                  <Typography variant="body2" color="text.secondary">Aún no se registran reseñas verificadas.</Typography>
                )}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
      <Dialog open={preview} onClose={() => setPreview(false)} fullWidth>
        <DialogTitle>Vista previa de tu ficha</DialogTitle>
        <DialogContent>
          <CommercialPreview form={form} token={token} />
        </DialogContent>
        <DialogActions><Button onClick={() => setPreview(false)}>Cerrar</Button></DialogActions>
      </Dialog>
    </Box>
  );
}
