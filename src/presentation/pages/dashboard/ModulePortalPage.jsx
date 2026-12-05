// ==============================================================================
// GYM VIP — Portal Post-Acceso de Módulos Autorizados (Antigravity / MUI)
// Muestra una tarjeta accionable por capacidad autorizada; 1-2 cols en móvil.
// ==============================================================================

import React,{useState} from 'react';
import { Alert, Box, Button, Card, CardActionArea, CardActions, CardContent, Chip, Stack, TextField, Typography } from '@mui/material';
import { Icon } from '../../components/common/Icons.jsx';
import { getReadableRoleLabel, getUserDisplayName } from '../../../domain/model/moduleCatalog.js';

export default function ModulePortalPage({ user, modules = [], scope = null, onSelectModule, beta=false, contextSelector, onUseLegacy, preferences, onFavoriteToggle }) {
  if(beta)return <SuperAdminModuleHub {...{user,modules,scope,onSelectModule,contextSelector,onUseLegacy,preferences,onFavoriteToggle}}/>;
  const displayName = getUserDisplayName(user);
  const roleLabel = getReadableRoleLabel(user);

  return (
    <Box component="section" aria-labelledby="module-portal-heading" sx={{ maxWidth: 1240, mx: 'auto', py: { xs: 1, md: 2 } }}>
      <Stack spacing={1.2} mb={3}>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <Chip label={roleLabel} color="primary" size="small" />
          {scope?.organizationName && (
            <Chip
              label={`${scope.organizationName}${scope.branchName ? ` · ${scope.branchName}` : ''}`}
              variant="outlined"
              size="small"
            />
          )}
        </Stack>
        <Typography id="module-portal-heading" variant="h4" sx={{ fontWeight: 800 }}>
          Hola, {displayName}
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Elige el área en la que deseas trabajar.
        </Typography>
      </Stack>

      {modules.length === 0 ? (
        <Card variant="outlined">
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Sin módulos operativos asignados
            </Typography>
            <Typography color="text.secondary">
              Tu cuenta no tiene capacidades habilitadas en este contexto. Solicita actualización de permisos a tu administrador.
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Box className="module-portal-grid" role="list" aria-label="Módulos autorizados">
          {modules.map((mod) => (
            <Card key={mod.id} variant="outlined" role="listitem" className="module-portal-card">
              <CardActionArea
                onClick={() => onSelectModule?.(mod)}
                aria-label={`Abrir módulo ${mod.title}: ${mod.destinationLabel}`}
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
                    <span>Ingresar al módulo</span>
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

function SuperAdminModuleHub({user,modules,scope,onSelectModule,contextSelector,onUseLegacy,preferences,onFavoriteToggle}) {
  const [search,setSearch]=useState('');
  const filtered=modules.filter(item=>[item.title,item.description].join(' ').toLocaleLowerCase('es-PE').includes(search.trim().toLocaleLowerCase('es-PE')));
  const quick=(ids,label)=>ids?.length>0&&<Stack sx={{gap:1,mb:2}}>
    <Typography component="h2" variant="subtitle2">{label}</Typography>
    <Stack direction="row" sx={{gap:1,flexWrap:'wrap'}}>{ids.map(id=>modules.find(item=>item.id===id)).filter(Boolean).map(item=><Button key={item.id} variant="outlined" size="small" onClick={()=>onSelectModule(item)}>{item.title}</Button>)}</Stack>
  </Stack>;
  return <Box component="section" aria-labelledby="super-admin-hub-title" sx={{maxWidth:1280,mx:'auto',minWidth:0}}>
    <Stack direction={{xs:'column',md:'row'}} sx={{gap:2,justifyContent:'space-between',alignItems:{md:'center'},mb:3}}>
      <Box sx={{minWidth:0}}>
        <Stack direction="row" sx={{gap:1,alignItems:'center',flexWrap:'wrap',mb:1}}>
          <Typography id="super-admin-hub-title" component="h1" variant="h4">Centro de espacios de trabajo</Typography><Chip label="Beta" size="small" color="primary" variant="outlined"/>
        </Stack>
        <Typography color="text.secondary">Hola, {getUserDisplayName(user)}. Elige un área y conserva el contexto de tu trabajo.</Typography>
      </Box>
      <Button variant="outlined" onClick={onUseLegacy} sx={{flexShrink:0}}>Usar navegación anterior</Button>
    </Stack>
    {contextSelector}
    {scope?.organizationName&&<Typography variant="body2" color="text.secondary" sx={{mb:2}}>Contexto actual: {scope.organizationName}{scope.branchName?' · '+scope.branchName:' · Todas las sedes'}</Typography>}
    {quick(preferences?.favorites,'Favoritos')}
    {quick(preferences?.recent,'Accesos recientes')}
    <TextField fullWidth label="Buscar espacio de trabajo" value={search} onChange={event=>setSearch(event.target.value)} sx={{mb:3}}/>
    {!filtered.length&&<Alert severity="info">No hay espacios autorizados que coincidan con la búsqueda.</Alert>}
    <Box role="list" aria-label="Espacios de trabajo autorizados" sx={{display:'grid',gridTemplateColumns:{xs:'1fr',sm:'repeat(2,minmax(0,1fr))',lg:'repeat(3,minmax(0,1fr))'},gap:2}}>
      {filtered.map(item=><Card key={item.id} role="listitem" variant="outlined" sx={{minWidth:0,display:'flex',flexDirection:'column'}}>
        <CardActionArea onClick={()=>onSelectModule(item)} aria-label={'Abrir espacio '+item.title} sx={{flex:1}}>
          <CardContent sx={{p:2.5}}>
            <Stack direction="row" sx={{gap:1.5,alignItems:'center',mb:1.5}}><Icon name={item.iconName} size={22}/><Typography component="h2" variant="h6" sx={{overflowWrap:'anywhere'}}>{item.title}</Typography></Stack>
            <Typography variant="body2" color="text.secondary">{item.description}</Typography>
          </CardContent>
        </CardActionArea>
        <CardActions sx={{px:2,pb:1.5}}><Button size="small" aria-pressed={preferences?.favorites.includes(item.id)??false} onClick={()=>onFavoriteToggle(item.id)}>{preferences?.favorites.includes(item.id)?'Quitar de favoritos':'Guardar favorito'}</Button></CardActions>
      </Card>)}
    </Box>
  </Box>;
}
