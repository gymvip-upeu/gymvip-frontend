import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';

import { safeMediaUrl } from '../../../domain/model/commercialProfile.js';

export default function ProfileImage({ src, token, organizationId, alt, sx = {}, ...props }) {
  const { loadProfileImage, isProtectedProfileImage } = useApplicationServices().profileMedia;

  const [image, setImage] = useState(null);
  const [failedSource, setFailedSource] = useState(null);
  const binding = `${token || 'public'}:${organizationId || ''}:${src}`;
  const failed = failedSource === binding;
  const remote = safeMediaUrl(src);
  const protectedPath = isProtectedProfileImage(src);
  useEffect(() => {
    if (!protectedPath || !token) return undefined;
    const controller = new AbortController();
    let objectUrl;
    let active = true;
    loadProfileImage(src, token, organizationId, controller.signal).then((url) => {
      objectUrl = url;
      if (active) setImage({ source: binding, url });
      else URL.revokeObjectURL(url);
    }).catch(() => { if (active) setFailedSource(binding); });
    return () => { active = false; controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [src, token, organizationId, protectedPath, binding]);
  const displayed = protectedPath ? image?.source === binding && image.url : remote;
  if (!displayed || failed) return <Box role="img" aria-label={alt} sx={{ ...sx, display: 'grid', placeItems: 'center', bgcolor: 'action.hover', color: 'text.secondary', fontSize: 12 }}>{failed || (!protectedPath && !remote) ? 'Imagen no disponible' : 'Cargando…'}</Box>;
  return <Box component="img" src={displayed} alt={alt} onError={() => setFailedSource(binding)} referrerPolicy="no-referrer" sx={sx} {...props} />;
}
