// ==============================================================================
// GYM VIP â€” Portal Post-Acceso de MÃ³dulos Autorizados (Antigravity / MUI)
// Muestra una tarjeta accionable por capacidad autorizada; 1-2 cols en mÃ³vil.
// ==============================================================================

import React from 'react';
import { Box, Card, CardActionArea, CardContent, Chip, Stack, Typography } from '@mui/material';
import { Icon } from '../../components/common/Icons';
import { getReadableRoleLabel, getUserDisplayName } from '../../services/moduleCatalog';

export default function ModulePortalPage({ user, modules = [], scope = null, onSelectModule }) {
  const displayName = getUserDisplayName(user);
  const roleLabel = getReadableRoleLabel(user);

  return (
    <Box component="section" aria-labelledby="module-portal-heading" sx={{ maxWidth: 1240, mx: 'auto', py: { xs: 1, md: 2 } }}>
      <Stack spacing={1.2} mb={3}>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <Chip label={roleLabel} color="primary" size="small" />
          {scope?.organizationName && (
            <Chip
              label={`${scope.organizationName}${scope.branchName ? ` Â· ${scope.branchName}` : ''}`}
              variant="outlined"
              size="small"
            />
          )}
        </Stack>
        <Typography id="module-portal-heading" variant="h4" sx={{ fontWeight: 800 }}>
          Hola, {displayName}
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Elige un mÃ³dulo de trabajo segÃºn tus permisos efectivos para iniciar o cambiar de tarea sin perder contexto.
        </Typography>
      </Stack>

      {modules.length === 0 ? (
        <Card variant="outlined">
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Sin mÃ³dulos operativos asignados
            </Typography>
            <Typography color="text.secondary">
              Tu cuenta no tiene capacidades habilitadas en este contexto. Solicita actualizaciÃ³n de permisos a tu administrador.
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Box className="module-portal-grid" role="list" aria-label="MÃ³dulos autorizados">
          {modules.map((mod) => (
            <Card key={mod.id} variant="outlined" role="listitem" className="module-portal-card">
              <CardActionArea
                onClick={() => onSelectModule?.(mod)}
                aria-label={`Abrir mÃ³dulo ${mod.title}: ${mod.destinationLabel}`}
                sx={{ height: '100%', alignItems: 'flex-start', justifyContent: 'flex-start', display: 'flex' }}
              >
                <CardContent sx={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 1.5, p: { xs: 2, md: 2.5 } }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                    <Box className="module-portal-icon" aria-hidden="true">
                      <Icon name={mod.iconName || 'grid'} size={22} color="var(--color-gold)" />
                    </Box>
                  </Stack>

                  <Box>
                    <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>
                      {mod.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.45 }}>
                      {mod.description}
                    </Typography>
                  </Box>

                  <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mt: 'auto', pt: 1, color: 'primary.main', fontWeight: 700, fontSize: '13px' }}>
                    <span>Ingresar al mÃ³dulo</span>
                    <Icon name="chevron-right" size={16} />
                  </Stack>
                </CardContent>
              </CardActionArea>
            </Card>
          ))}
        </Box>
      )}
    </Box>
  );
}
