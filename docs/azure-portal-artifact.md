# Artefacto del portal para la aplicación Azure existente

El portal publicado continúa en Vercel. Este paquete prepara su alojamiento en la Container App existente; no publica ni aprovisiona recursos.

`node scripts/build-azure-portal.mjs` genera `node_modules/.cache/gymvip-azure/package/`. Contiene `dist/` y `portal-manifest.json`, separados del `dist/` habitual de Vercel. CI lo conserva como `azure-portal-<SHA>` después de aprobar las pruebas del mismo commit. No se incluyen compilaciones en Git.

El build usa la API del mismo origen y la landing pública existente. Deshabilita la lectura de archivos `.env`, hereda únicamente variables de herramientas del sistema y no recibe credenciales cloud ni tokens de carga Sentry. La configuración Vite habitual y el despliegue Vercel conservan su comportamiento.

El manifiesto de esquema 1 registra el commit completo, `sourceTreeClean`, las rutas SPA, las cabeceras de seguridad existentes y un inventario ordenado de nombres, tamaños y SHA-256. Solo admite index, logo, configuración pública y assets con huella Vite. Rechaza mapas, enlaces, archivos inesperados, índice ausente y tamaños excesivos. No añade contraseñas ni tokens.

El consumidor backend deberá exigir `sourceTreeClean=true`, obtener el artefacto del CI aprobado del SHA incluido en develop y volver a verificar todo el inventario. Un manifiesto generado localmente con cambios sin commit sirve para comprobar el build, sin acreditar procedencia para publicación. El JSON no constituye por sí mismo una firma ni sustituye la procedencia de GitHub Actions.

Pendiente del adaptador Spring: recarga de rutas, GET/HEAD, activación/recuperación, caché/CSP, 404 para assets ausentes y protección REST sin cambios. Debe conservar `/api/v1`, health y actuator fuera del fallback SPA y registrar ambos commits en la imagen. La URL Azure se entregará únicamente después de probar esa publicación. El paquete no activa telemetría opcional ni modifica consentimiento.

Pruebas: `node --test tests/azurePortalArtifact.test.js`. El contrato de enlaces simbólicos se ejecuta en CI Linux; Windows lo omite porque requiere privilegios adicionales. No se habilitan permisos del sistema para esa prueba.
