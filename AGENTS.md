# Instrucciones para Agentes y Desarrolladores — GYM VIP Frontend

> **Repositorio:** `gymvip-frontend`  
> **Documentación Canónica Centralizada:** Carpeta raíz `../documentos/`<br>
> **Nota sobre Enlaces:** Los enlaces a `../documentos/` están configurados para el espacio de trabajo local integrado `GYMVIP/`. Si este repositorio se clona de manera aislada, dichos enlaces no resolverán localmente.

---

## 1. Reglas Clave para este Repositorio:
1. **Rama de Trabajo:** Trabajar en `ACOSTA-MEJORAS-Y-ACTUALIZACIONES`, conforme al AGENTS raíz. NUNCA modificar directamente `main`, `develop` ni ramas individuales de compañeros. Entregar por PR con CI del SHA pertinente.
2. **Stack Real:** React 18.3.1, Vite ^6.4.6, JavaScript/JSX, MUI ^9.6.0 y Emotion. Clean Architecture: `app`, `domain`, `data`, `presentation`, `di` y `shared`. Dominio sin React/HTTP/DOM/storage; presentación recibe casos de uso mediante ApplicationContext, sin importar data/di, usar fetch ni acceder a localStorage/sessionStorage. El composition root es `src/di/createApplication.js`.
3. **Diseño Visual:** Priorizar MUI, Emotion y tokens centralizados conforme al AGENTS raíz. CSS especializado en `src/presentation/theme/`, assets en `src/presentation/assets/`. Conservar acceso, temas, guías y flujo de sesión al reorganizar archivos.
4. **Cero Dependencias Innecesarias:** **NO utilizar `lucide-react`, `framer-motion` ni librerías externas no instaladas**. Toda la iconografía se implementa mediante componentes SVG nativos en línea en [`src/presentation/components/common/Icons.jsx`](./src/presentation/components/common/Icons.jsx). `espree` es dependencia de desarrollo explícita para analizar imports JS/JSX, reexports y lazy imports; no forma parte del bundle de negocio.
5. **Seguridad Estricta:**
   - NUNCA colocar credenciales de PostgreSQL ni secretos en variables `VITE_*`.
   - NUNCA almacenar contraseñas en React, `localStorage` ni `sessionStorage`.
   - La reautenticación de sesiones bloqueadas valida exclusivamente contra el backend en `/api/v1/auth/login`.
6. **Comandos de Verificación:**
   - Instalación limpia: `npm ci`
   - Servidor local (puerto 5173): `npm run dev`
   - Pruebas unitarias de HTTP y sesión: `npm test`
   - Límites entre capas: `npm run check:architecture`
   - Empaquetado de producción: `npm run build`

---

## 2. Regla de Documentación Viva por Cambio Significativo

Cualquier cambio relevante debe actualizar su documento correspondiente en `../documentos/` en la raíz de GYMVIP:
- Si cambia un endpoint, DTO, header o respuesta: actualizar [`../documentos/APIDOCUMENTATION.md`](../documentos/APIDOCUMENTATION.md).
- Si cambia una vista, componente, imagen o flujo visual: actualizar [`../documentos/DESIGN.md`](../documentos/DESIGN.md).
- Si cambia stack, dependencias o infraestructura: actualizar [`../documentos/FICHA_TECNICA.md`](../documentos/FICHA_TECNICA.md).
- Si cambia arquitectura, ERD o comportamiento dinámico: actualizar [`../documentos/ARQUITECTURA_Y_MODELOS.md`](../documentos/ARQUITECTURA_Y_MODELOS.md) y [`../documentos/c4.uml`](../documentos/c4.uml).
- Si se ejecutan pruebas o se corrigen hallazgos de seguridad: actualizar [`../documentos/EVIDENCIAS_QA_SEGURIDAD.md`](../documentos/EVIDENCIAS_QA_SEGURIDAD.md).
- Si cambia el estado de una HU o la entrega del sprint: actualizar [`../documentos/ESTADO_PROYECTO.md`](../documentos/ESTADO_PROYECTO.md).
- Si cambian reglas de negocio, decisiones o DoD: actualizar [`../documentos/REGLAS.md`](../documentos/REGLAS.md).
