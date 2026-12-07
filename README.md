# GYM VIP — Portal web

[CI y evidencia por commit](https://github.com/gymvip-upeu/gymvip-frontend/actions/workflows/ci.yml)

SPA de gestión multiempresa: miembros y membresías, asistencia, personal, comercio e inventario, finanzas, comunicación, soporte y consola SaaS. La interfaz conserva autorización por rol, empresa y sede; la API vuelve a comprobar cada operación.

Esta documentación corresponde a `Desarrollo-de-gym-multiempresa`. La rama se revisa por PR hacia `develop`. La consola permite a SUPER_ADMIN aprobar solicitudes B2B desde la tabla y abrir el alta directa. La activación del contacto llega por enlace de un uso. Membresías usa el catálogo de la empresa seleccionada, conserva estados separados de carga y ofrece un reintento. Los permisos efectivos y cambios de estado se resuelven en la API.

Otros módulos: directorio y caja, asistencia QR, horarios, inventario y compras, planes, preparación de pedidos y retiro, importación con vista previa, reportes, soporte, avisos, perfil y preferencias. La web pública y el cliente móvil usan contratos específicos de la misma API.

En Importación masiva, SUPER_ADMIN puede abrir el historial global, entrar al lote y asociar sus empresas pendientes con una afiliación aprobada. El servidor valida RUC y contacto. Tras la activación, se vuelve a validar el XLSX original antes de confirmar. Para sedes y activos, dejar vacío el código externo permite que la API genere el código y lo devuelva en el resultado.

## Operación multiempresa

| Área | Alcance en esta rama |
| --- | --- |
| Afiliaciones B2B | Consulta fiscal, revisión y aprobación desde la tabla y alta directa por SUPER_ADMIN. El portal verifica la versión del contrato antes de enviar un comando de aprobación y conserva su idempotencia si la respuesta es incierta. |
| Empresas y sedes | Búsqueda por nombre o RUC, códigos de sede generados por la API y designación de gerente con revisión, ámbito e historial. La sede principal de la cuenta determina su elegibilidad. |
| Navegación de plataforma | El acceso de SUPER_ADMIN abre el centro de módulos con el modo hub habilitado. Las rutas directas conservan permisos. Dentro de un espacio se vuelve a Módulos mediante la acción de cabecera. |
| Centro de datos | Plantillas XLSX para personal y stock inicial, vista previa, corrección y confirmación. CSV paginado de miembros, personal, stock de suplementos, activos fijos y Kardex según permisos y ámbito. El Kardex conserva el signo del movimiento, el saldo y la hora UTC. Los activos y el Kardex requieren la API del PR #41. |
| Comercio e inventario | Catálogo, pedidos, reservas, conciliación operativa, preparación y retiro. El ticket de retiro y la constancia de pago tienen flujos separados. |

Los flujos que dependen de la API requieren el backend aprobado del PR #39 o una revisión posterior compatible. El CI de `0845762` verificó 318 pruebas y los recorridos B2B y de datos a 390 y 1440 px con respuestas sintéticas. El despliegue de producción y la entrega de invitaciones se verifican por separado. [Último CI funcional](https://github.com/gymvip-upeu/gymvip-frontend/actions/runs/47086601860)

## Arquitectura

La migración del 02/12/2026 adapta las capas del proyecto de referencia Kotlin/Compose a React. Las dependencias se comprueban sobre todo `src/`; el nombre de una carpeta por sí solo no acredita la separación.

```text
src/
  main.jsx                     # montaje DOM
  app/                         # bootstrap, router, composición con React
    routes/
  domain/                      # JavaScript independiente de React y navegador
    model/                     # catálogo, perfil comercial, validaciones, modelos
    policy/                    # RBAC, alias, ámbitos y reglas de acceso
    repository/                # puertos: capacidades requeridas al adaptador
    usecase/                   # acciones de aplicación con puertos inyectados
    error/
  data/
    remote/                    # endpoints, multipart, HTTP y lectura de respuestas
    repository/                # implementaciones de puertos
    mapper/                    # JSON/DTO ↔ modelo
    session/                   # persistencia, actividad y control de ámbito HTTP
    local/                     # preferencias, borradores y lecturas locales
    browser/                   # consentimiento, permisos y sonido
    config/                    # configuración pública de despliegue
    telemetry/
  presentation/
    pages/                     # agrupación por dominio funcional
    components/
    hooks/
    contexts/                  # ApplicationContext recibe los casos ya construidos
    guards/
    layouts/
    navigation/
    model/
    utils/
    theme/
    assets/
  di/createApplication.js      # selecciona implementaciones y construye casos de uso
  shared/utils/                # utilidades puras realmente comunes
```

```mermaid
flowchart LR
  APP[app: bootstrap] --> DI[di: createApplication]
  APP --> UI[presentation: React]
  DI --> DATA[data: repositorios HTTP y navegador]
  DI --> UC[domain: casos de uso]
  UI --> UC
  UC --> PORT[domain: contratos de repositorio]
  DATA --> PORT
```

`domain` solo importa dominio/shared. `presentation` solo importa presentación/domain/shared: no importa data/di, no ejecuta fetch y no accede directamente a localStorage/sessionStorage. `data` no importa UI. Las instancias concretas se seleccionan en di y se entregan a React desde app, sin localizador global de servicios.

## Recorrido para explicar y probar

**Guardar suplemento:** `presentation/components/catalog/SupplementEditor.jsx` obtiene `catalog` desde `useApplicationServices()`. `domain/usecase/catalogUseCases.js` ejecuta las validaciones de `domain/model/catalog.js` y solo llama al puerto si son válidas. `data/repository/catalogRepository.js` adapta el cliente de `data/remote/catalogApi.js`, responsable de FormData, HTTP, versión y comprobación de la respuesta. El test sustituye ese repositorio por un fake sin red y demuestra que un precio negativo no dispara una escritura.

**Personal:** `useStaff` recibe el grupo staff. `staffUseCases.js` valida y normaliza el alta; los roles, alias y ámbitos conservan sus políticas existentes. El repositorio entrega los argumentos de empresa/sede al adaptador, sin elegir otra empresa predeterminada.

**Perfil comercial:** las reglas de slug, servicios, imágenes y horarios residen en domain/model; el guardado las verifica en el caso de uso. `data/mapper/commercialProfileMapper.js` transforma columnas JSON y DTOs; React no serializa el contrato remoto.

**Sesión:** `AuthContext` coordina el estado visual y los eventos. Lectura, escritura, limpieza de legado y actividad se hacen mediante un puerto reemplazable. El adaptador comprueba el token vigente al registrar actividad para no escribir sobre otra sesión.

Los casos sencillos de consulta delegan al puerto; los que tienen reglas incorporan validación/orquestación. No se han creado entidades artificiales para cada respuesta ni se ha sustituido el backend como autoridad de seguridad. Los nombres históricos de algunas acciones terminados en `Api` conservan compatibilidad local de llamadas; en presentación son capacidades del caso de uso, no imports del transporte.

## Tecnologías

React 18.3.1; JavaScript/JSX; Vite ^6.4.6; MUI ^9.6.0; Emotion; MUI X Charts; Sentry. Node 22 en CI. Espree 11.2.0 analiza JS/JSX en desarrollo/CI y no se incluye como dependencia funcional de la SPA. Se conserva `package-lock.json` y no se añadió un framework de DI.

## Desarrollo y validación

```sh
npm ci
npm run dev
npm run lint
npm test
npm run check:architecture
npm run build
```

`npm test` ejecuta pruebas de contratos remotos, sesión, MFA, roles canónicos/alias, ámbitos, idempotencia y dominio. `check:architecture` resuelve imports estáticos/dinámicos y reexports, detecta cruces prohibidos y módulos sin resolver. Sus fixtures comprueban también alias y accesos indebidos a plataforma. No existe una lista de módulos excluidos para aprobar el análisis.

El build conserva lazy routes y chunks; postbuild impide publicar source maps. CI ejecuta además los scripts Playwright existentes para roles, rutas, integración/importación, espacios de trabajo, MFA y comercio a 1440/390 px con API simulada. Esa evidencia no acredita entrega externa de correo, push o un cobro real.

## Configuración y despliegue

`VITE_API_BASE_URL` es la URL pública HTTPS de la API, nunca una clave. Se configura en el proveedor de despliegue y requiere reconstruir la SPA para aplicarse. `src/data/config/environment.js` centraliza y valida la configuración pública; rechaza URLs con credenciales. Desarrollo puede usar proxy relativo; `GYMVIP_PROXY_TARGET` selecciona su destino. Conservar las variables públicas descritas en `.env.example` usando un archivo privado local para valores reales.

El frontend conserva sus reglas SPA para Vercel y su workflow manual de Azure. Un PR no acredita un despliegue ni habilita cobros reales. La autorización y CORS se comprueban en backend; un guard de React no los sustituye.

Nunca subir .env, contraseñas, secretos, dist o node_modules. El cambio de arquitectura no concede permisos ni modifica los contratos públicos de la API.

## Documentación y contribución

La documentación canónica está en `../documentos/` del workspace GYMVIP. Esos enlaces requieren clonar el ecosistema en su estructura oficial:

- [Diseño aprobado](../documentos/GYM-VIP-V6/V6.2/13_CLEAN_ARCHITECTURE_FRONTEND_DISENO.md).
- [Plan y ledger](../documentos/GYM-VIP-V6/V6.2/14_PLAN_CLEAN_ARCHITECTURE_FRONTEND.md).
- [Arquitectura y modelos](../documentos/ARQUITECTURA_Y_MODELOS.md).
- [Evidencias QA](../documentos/EVIDENCIAS_QA_SEGURIDAD.md).

Trabajar en `Desarrollo-de-gym-multiempresa` y presentar PR hacia `develop` con CI del SHA pertinente. Cada commit tiene un propósito y usa el prefijo `feature -`, `fix -` o `docs -`, con un máximo de 20 caracteres para el mensaje completo.

## Privacidad del navegador

La primera visita permite seguir usando el portal mientras muestra una franja inferior de hasta un cuarto de la pantalla. Configurar abre las preferencias detalladas. Aceptar o rechazar conserva la decisión por versión. Escape descarta cambios pendientes y devuelve el foco al botón que abrió la configuración. El permiso de notificaciones se solicita desde las preferencias y la telemetría se activa por consentimiento expreso.


## Fase 0 · Sedes, personal y operación

El alta de sede usa código corto visible y de solo lectura, departamento/provincia/distrito del catálogo INEI compartido con el portal, días y horas definidos y aforo entero con límites. La empresa y sede seleccionadas se conservan en cada operación. El alta de personal distingue empresa activa de licencia activa y explica activaciones pendientes o fallos de consulta antes de permitir el formulario.

Traslados permite revisar solicitudes en el ámbito autorizado y configurar por plan una política versionada. Se conservan los alias históricos ADMIN/GERENTE; una respuesta incompleta no confirma el cambio. Solicitar un traslado no equivale a cambiar la sede preferida.

La venta de mostrador sandbox conserva UUID y contenido de una solicitud incierta al recargar. Usa precios del servidor y crea efectivo pendiente, sin marcarlo como cobrado ni emitir CPE. SUPER_ADMIN no adquiere esta venta diaria por seleccionar empresa.

Las pruebas de interfaz a 390/1440 abarcan empresa/sede, errores, sesión reemplazada, reintentos e idempotencia. El CI ejecuta los scripts versionados de estos recorridos y privacidad, además de contratos, lint, build y límites de capas. Consultar el resultado del SHA del PR; estos cambios no se declaran disponibles en producción hasta verificar el despliegue.

## Paquete Azure sin recursos nuevos

Además del despliegue Vercel, CI prepara un [artefacto verificable del portal](docs/azure-portal-artifact.md) para alojarlo en la aplicación Azure existente. Mantiene Clean Architecture y usa una compilación aislada, API del mismo origen, SHA fuente e inventario SHA-256. No carga `.env` privados ni publica automáticamente. El adaptador Spring y su comprobación real siguen pendientes; el paquete no equivale a un portal Azure desplegado.
