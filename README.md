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

## Fases 1–2 · Corte local pendiente de validación

Empresas y Sedes incorpora un editor de tipo de negocio y actividades: catálogo de seis tipos, empresa explícita, permisos corporativos, confirmación y revisión optimista. Los alias históricos conservan su correspondencia. Modelo y política viven en `domain`, contratos en `domain/repository`, adaptadores/mapas en `data`, composición en `di` y vistas MUI en `presentation`.

Entrenamiento incorpora espacios por sede, con aforo, código generado, edición e inactivación. El formulario de clase permite elegir una sala, muestra confirmación y usa el control de aforo y superposición del backend. El listado muestra la sala asignada. Fallos de espacios no borran clases ni rutinas y los guardados inciertos requieren consultar el estado antes de repetirlos.

Este incremento requiere V68/V69 y sus endpoints del backend. Las pruebas, builds y revisión final se dejan para el cierre por instrucción del propietario. Los cambios nuevos son NO VALIDADOS y no están publicados; el CI anterior no los certifica. No se habilitan cobros reales ni se altera infraestructura.

Reservas y lista de espera añade un panel por empresa/sede con cupos confirmados, personas en espera, posición e historial de cancelaciones. Cancelar una clase futura requiere permiso, motivo y confirmación; una respuesta incierta obliga a consultar el estado. Modelo/puerto/casos de uso en domain, transporte/mapeo en data y composición en di. Requiere las extensiones V71 del backend y separa los errores de participantes, clases y rutinas. Este incremento local no está compilado, probado ni publicado todavía.

## Fase 3 · Finanzas y POS en implementación

La caja usa el contrato /api/v1/finance/cash-registers y V72. Distingue efectivo de medios electrónicos, capacidades autorizadas del servidor, fondo inicial de ventas y saldo histórico sin clasificar. Apertura/movimiento/cierre/corrección requieren revisión y confirmación; el contado no se completa con el esperado. Conserva intentos inciertos por cuenta/empresa/sede/API en la pestaña, sin credenciales. Detalle y exportación por rol, contraasientos manuales y asignación explícita de pedidos pendientes por gerente.

El POS comprueba caja SANDBOX abierta antes de crear una venta nueva; crear pedido no confirma pago. Confirmación de efectivo, ingreso de caja, inventario, preparación y retiro conservan operaciones separadas y trazables. La conciliación de membresías permanece en su pestaña y sus errores no invalidan la caja. Se mantienen capas domain/data/di/presentation y tokens MUI existentes. Este incremento es código local NO VALIDADO: pruebas, builds, revisión visual, CI y publicación quedan para el cierre. Sin cobros reales ni emisión CPE acreditada por esta vista.

El catálogo de planes incorpora modalidad individual, familiar, estudiantil o por sesiones y conserva duración, tarifa y condiciones históricas. El formulario MUI presenta límites y una confirmación antes de guardar. La actualización de condiciones exige la versión del plan, y la respuesta debe confirmar la modalidad solicitada: no se acepta una degradación silenciosa de un servidor antiguo.

En Membresías y Cobros, la ficha seleccionada abre un panel independiente para acreditación estudiantil, períodos/saldo de sesiones y beneficiarios familiares. El buscador ofrece fichas activas de la misma sede, sin pedir UUID al operador. Los cambios requieren consentimiento o revisión de evidencia según el caso, confirmación, permisos y estado de servidor actualizado. Modelo/política/puerto/casos de uso permanecen en domain; transporte y mapeo en data; selección de adaptadores en di; vistas en presentation. Un fallo de ese panel no elimina el historial de cobros. Este código nuevo también está pendiente de la campaña final de validación.

## Fase 3 · Conciliación app y POS en implementación

Finanzas incorpora la pestaña Conciliación app y POS, con filtros aplicados, paginación, prueba del pago, entorno, estado, detalle y referencia enmascarada. El gerente autorizado puede vincular un ingreso manual existente sin aumentar el saldo otra vez; la confirmación conserva un intento incierto por cuenta/empresa/sede/API. Aprobar un pedido permite seleccionar ese movimiento desde el primer registro y exige importe verificado exacto. No simula pago de proveedor por evidencia o UNKNOWN.

Modelo/puerto/casos de uso están en domain; adaptadores y mapeo en data; composición en di; vistas MUI en presentation. Requiere contratos/migraciones V73–V74 del backend y conserva caja y conciliación de membresías. Código local NO VALIDADO, sin pruebas, builds, render/detector, CI, commit o publicación de este corte; validación diferida al final. No activa cobros reales ni cambia infraestructura.

## Fase 3 · Devoluciones y reportes app/POS en implementación

Conciliación añade devoluciones con historial, importes disponibles, referencia enmascarada y capacidades del servidor. El gerente autorizado confirma una devolución manual ya entregada; puede seleccionar un egreso existente sin descontarlo de nuevo. No simula reembolso de pasarela ni repone inventario. La identidad y cuerpo de un intento incierto se conservan por cuenta/empresa/sede/API/pedido para recuperarlo sin duplicar registros.

Finanzas añade Reporte app y POS: fechas Lima, origen/medio, cobros, devoluciones manuales/proveedor, revisión actual, advertencias de exclusión y CSV por permiso. Totales/CSV abarcan todo el período; detalle paginado25, sin sumar otra vez movimientos de caja. No anuncia el saldo como utilidad o neto bancario. Domain contiene modelos/puertos/casos de uso; data transporte/mapeo; di composición; presentation MUI. Requiere V75 del backend. Código local NO VALIDADO: pruebas, builds, render/detector, CI y publicación para el cierre; no activa cobros reales ni infraestructura nueva.

## Fase 3 · Entrega e inventario tras devoluciones en implementación

El detalle de devoluciones añade cierre operativo con decisiones autorizadas, unidades por producto/destino, límites, acta de recepción, inspección y confirmación. Conserva historial, referencia enmascarada y el mismo intento ante respuesta incierta. Ajuste parcial sin cancelar productos exige ticket nuevo; cancelación total anula entrega/ticket, recepción física distingue vendible/cuarentena/baja y una compensación sin productos no inventa stock.

Se mantienen domain/data/di/presentation, MUI/tokens y exclusión de operaciones activas en el detalle. Conciliación añade REFUNDED y reconoce cierres resueltos sin borrar evidencia financiera; disputas independientes siguen visibles. Requiere V76 y sus endpoints del backend. Código local NO VALIDADO: pruebas, builds, render/detector, revisión final, CI y publicación al cierre. No activa cobros, servicios o una APK nueva.

Regla adicional del cierre V76: la recepción física puede registrarse aunque el dinero devuelto todavía no cubra el valor de las unidades recibidas/clasificadas, calculado con el precio final pagado. Esa diferencia mantiene la retención financiera; no se entrega dinero automáticamente ni se liquida la deuda por reponer stock. Detalle añade physicalValuePen/uncoveredValuePen y la decisión conserva el valor físico de su snapshot. Una devolución financiera posterior y su decisión correspondiente pueden completar el cierre. Probar recepción con importe insuficiente, saldo pendiente visible, reembolso posterior y resolución sin reponer otra vez.

## Fase 3 · Cuarentena y revisión en implementación

Inventario y activos añade Cuarentena y revisión: listado filtrado/paginado, saldo por lote, detalle/historial y decisiones de liberación/baja/retención con confirmación. Usa capacidades del servidor y recupera el mismo intento incierto por cuenta/empresa/sede/API; carga y fallo del detalle se separan del listado. Mantener retenido no duplica cantidades, liberar exige aptitud para venta y no cambia pagos. La vista de devoluciones distingue destino actual e historial original.

Domain contiene modelo/puerto/casos de uso; data transporte/mapeo/repositorio; di composición; presentation el panel MUI. Requiere V77 y API de inventario del backend. Código local NO VALIDADO en Desarrollo-de-gym-multiempresa; pruebas/build/render390/1440/CI y publicación al cierre. No habilita cobros reales ni servicios nuevos.

## Fases 4 y 6 · Control y orientación por reglas (local)

Reportes incorpora comparación de sedes, mapa horario y pendientes financieros/inventario con período aplicado y capacidades del servidor. Domain define modelos/puerto/casos de uso; data valida contrato/adapta HTTP; di compone; presentation conserva MUI/tokens y reportes existentes. Dinero SANDBOX separado de utilidad y liquidación; snapshot actual separado del período.

Qué revisar primero deriva señales deterministas de los agregados autorizados y enlaza cash/inventory/clients solo con contexto/permisos. No es IA generativa, no envía notificaciones y no ejecuta cambios. La opción Todas las sedes conserva la selección. Render/390/1440, accesibilidad, pruebas/build/capas/CI y publicación pendientes al cierre. Código NO VALIDADO en Desarrollo-de-gym-multiempresa, sin dependencias o cobros nuevos.

## CRM/fidelización · incremento local

Directorio abre Seguimiento CRM por sede sin duplicar navegación. Domain modelos/puertos/casos de uso, data HTTP/mappers/repositorios, di composición, presentation MUI/tokens. Filtros aplicados/lista paginada, detalle/historial independientes, confirmación e intento recuperable. Traslado muestra histórico cancelable sin ficha nueva; propias/equipo según servidor.

Fidelización sustituye formulario legacy por búsqueda de miembro/saldo/historial y consentimiento delegado o ajuste entero confirmado. SUPER consulta; capacidades autorizadas. Requiere API nueva/V79 y publicación coordinada backend/web por legacy409. Sin campañas/canje monetario/cargos automáticos. NO VALIDADO en Desarrollo-de-gym-multiempresa; pruebas/capas/build/render390/1440/CI/revisión/PR/publicación al cierre. Plan: ../documentos/GYM-VIP-V7/PLAN_CRM_FIDELIZACION_MOVIL.md.

## Campañas CRM consentidas · código local

Dentro de seguimiento CRM, lista y editor inline de campañas IN_APP por sede con audiencia agregada, confirmación de publicación/cancelación, historial y recuperación de intento incierto. Domain contiene modelo/puerto/casos de uso, data HTTP/mappers/repositorio, di composición y presentation MUI/tokens. Capacidades del backend; plataforma consulta, gerentes autorizados gestionan. Máximo250 destinatarios, caducidad Lima y sin contactos/entrega falsa. Fidelización de personal señala nivel histórico discordante con acumulado.

Requiere V80/API y app coordinadas después de validar. NO VALIDADO: pruebas/capas/build/render390/1440/revisión/CI/PR/despliegue al final. No envíos externos, cargos o dependencias nuevas. Plan: ../documentos/GYM-VIP-V7/PLAN_CAMPANAS_PROGRESO.md.

## Beneficios por sede · código local

Fidelización añade catálogo y solicitudes con formularios de borrador, condiciones/coste/cupo/nivel/fecha, activar/inactivar e historial. Atención permite confirmar servicio realizado o cancelar y devolver puntos pendientes, según capacidad del servidor; SUPER/auditor consultan. Domain modelos/puertos/casos de uso, data HTTP/mappers/repositorio, di composición y presentation MUI/tokens. Resultado incierto recupera el mismo intento, sin repetir una operación por defecto.

Requiere V81/API coordinadas con móvil. Sin ofertas inventadas, dinero o stock de productos. NO VALIDADO: pruebas/capas/build/render390/1440/revisión/CI/PR/publicación al cierre. Plan: ../documentos/GYM-VIP-V7/PLAN_BENEFICIOS_PERSONALIZACION.md.

### Agenda de beneficios y avisos · local, NO VALIDADO

Puerto/casos de uso en domain, remotos/mappers/repositorio en data, composición DI y presentación MUI en Fidelización/Agenda. Selección de responsable autorizado por sede, rango/página, detalle/historial independiente, programación/reprogramación/anulación con motivo y confirmación, intento conservado por cuenta/empresa/sede/origen. Entrenamiento consulta agenda por alcance; bandeja/campana reutiliza fuente interna del backend. No dinero o puntos por programar. No pruebas/build/render/CI/PR/despliegue nuevos; publicación coordinada con V82 tras campaña final. Plan central: documentos/GYM-VIP-V7/PLAN_AVISOS_AGENDA_BENEFICIOS.md. Rama Desarrollo-de-gym-multiempresa, cobros reales sin activar y sin recursos nuevos.

### Consulta de disponibilidad integrada · local NO VALIDADO

Agenda Clean amplía su puerto/casos de uso/mappers/remoto con disponibilidad por solicitud. Consultar y revisar horario muestra cobertura de turno/cruces sin agenda ajena antes del modal; cambios del borrador/contexto invalidan el resultado y el backend revalida al confirmar. Mensajes de conflicto por whitelist SCHEDULE_*, sin cuerpos técnicos. HR informa Lima/nocturnos, evita doble envío y reinicia por contexto; Clases informa turno requerido. Sin pruebas/build/render/CI/PR/publicación en este corte. Plan central documentos/GYM-VIP-V7/PLAN_INTEGRACION_HORARIOS.md; coordinar publicación con backend V83 tras campaña final.


### Reprogramación y cambios de turnos · código local NO VALIDADO

Clases añade Reprogramar e Historial; RRHH tabla de turnos con Editar/Cancelar/Historial según capacidad del servidor. Clean: domain/model+repository+usecase, data/remote+mapper+repository, di y presentation/components/scheduling con MUI. Fecha/hora Lima, restricciones, motivo y confirmación, historia independiente y recuperación exacta por cuenta/ámbito/origen/recurso. Cancelar clase comprueba que no haya reprogramación incierta. No se modifican citas o pagos; la API revalida cobertura y participantes. Requiere V84/API y publicación coordinada tras validar; pruebas/capas/build/render390/1440/revisión/CI/commit/PR/despliegue NO EJECUTADOS. Plan central documentos/GYM-VIP-V7/PLAN_CAMBIOS_HORARIOS.md; rama Desarrollo-de-gym-multiempresa, sin cobros reales/recursos nuevos.


## Estado V7 · 08/12/2026

React18/MUI9/Vite6 con capas domain/application/infrastructure/presentation y contratos de ámbito. Validador de caracteres compartido conserva restricciones; contrato de pago exige resultado cierto.352 pruebas:351 pasan y1 omitida condicional Windows; lint/build/arquitectura aprobados. QA sintética390/1440 no sustituye pruebas API reales ni revisión de toda pantalla.

Trabajo en `Desarrollo-de-gym-multiempresa`; aceptación/publicación por incrementos y CI del SHA exacto. Sin cobros reales ni nuevos recursos cloud; piloto con límiteUS$25/mes. Véanse los documentos centralizados `../documentos/GYMVIP_V7_ESTADO_INICIAL.md` y `../documentos/GYM-VIP-V7/PLAN_VALIDACION_CIERRE_V7.md` para evidencias y pendientes. No se modificó main o develop en este corte.


## V7 · validación local y publicación por PR

La campaña completa del backend terminó el 08/12/2026 a las 17:05:36 (Lima): 1.235 pruebas, 0 fallos, 0 errores, 1 omisión de enlace simbólico Windows. PostgreSQL 18.7 temporal solo en loopback, esquema sintético recreado, Flyway hasta V85; apagado confirmado. No valida despliegue, pagos reales, emisión fiscal ni entrega FCM.

Corregidos el conflicto entre cancelación Orders y retención de revisión, el contrato DTO de candidatos, permisos de escrituras operativas y fixtures de integración (actores explícitos, caja sandbox, turnos compatibles, preservación de recibos inmutables). UNKNOWN nunca se convierte en pago. Las revisiones independientes cubren áreas específicas; no equivalen a auditoría exhaustiva de todas las funciones acumuladas.

Web: 356 casos, 355 aprobados y 1 omisión Windows, lint/build/arquitectura y 18 escenarios de permisos 390/1440 aprobados. Móvil: 255 pruebas en escritorio y en cada variante Android Debug/Release, sin fallos; no son 765 casos únicos. Comunicaciones: 13 pruebas simuladas aprobadas, sin envío real. La APK pública continúa siendo 1.1.18 build 20, anterior a estos cambios V7; no se publica una APK nueva en este corte.

Los cambios se preparan en Desarrollo-de-gym-multiempresa hacia develop mediante PR borrador. No se fusiona ni despliega este incremento sin CI del HEAD exacto y autorización correspondiente. Cobros reales desactivados, sin recursos/SKU/escala nuevos; límite US$25/mes conservado sin certificación nueva del gasto real. Fases V7 abiertas según la matriz de aceptación, no se asigna porcentaje inventado.


### Despliegue V7 verificado · 08/12/2026

Portal operativo en [Azure](https://gymvip-api-pilot.salmonwave-b60d55e2.westus.azurecontainerapps.io/login): backend fuente `97c8ae0`, portal fuente `a2fd663` (PR #35), revisión `gymvip-api-pilot--v4-97c8ae065886`. Se comprobaron disponibilidad PostgreSQL/servicio, login HTML, catálogo público y 14 comprobaciones CORS desde los orígenes Vercel; no equivalen a verificar todas las operaciones autenticadas ni entrega de proveedores.

Se conservan 0–1 réplicas, 0,5 CPU/1 GiB, servicios existentes y presupuesto mensual US$25. Culqi real sigue desactivado; Mercado Pago y POS siguen en sandbox. No se creó infraestructura ni una APK nueva.

Aceptación adicional de analítica: 58 pruebas nuevas, regresión completa 414 casos (413 aprobados, una omisión Windows, cero fallos). La suite comprueba contexto, períodos, coherencia de agregados, importes PEN y señales deterministas; no sustituye RBAC backend, E2E de cada gráfico ni abortos HTTP reales.


### V7: Reportes para Auditoria

La ruta dedicada de `AUDITOR_EMPRESA` y del alias `AUDITOR` conserva el contexto autorizado de empresa y sede al abrir la analitica de Reportes. Sigue siendo consulta: no agrega permisos ni acciones de operacion diaria. Se distinguen periodo escrito/aplicado, todas las sedes, vacio, rechazo, fallo e indicadores incoherentes; una respuesta tardia no sustituye la sede actual.

Regresion reproducible con UI real y HTTP sintetico, sin servicios externos:

```powershell
# Despues de npm ci y npm run build; Chromium instalado por Playwright
node scripts/qa-v7-operational.mjs qa-analytics-scope
```

Diez combinaciones (auditor canonico/alias, administrador, CONTADOR sin permiso y auditor con permiso revocado; 390/1440 px). El ultimo resultado y el CI del HEAD se registran en el PR y el ledger V7. CI ejecuta la misma campana y conserva capturas/recibos sinteticos. Suite web: 413 aprobadas, una omitida en Windows, cero fallos; build, lint y limites de arquitectura aprobados. Esta evidencia no certifica autorizacion backend, pagos reales, CPE ni latencia productiva. La correccion de Reportes del PR #34 ya esta integrada y publicada en Azure (incluida en el portal a2fd663), con CI 414/414 aprobado; no es una APK nueva.


### V7: compatibilidad de roles CRM

CRM y campañas reutilizan la normalizacion comun de roles: conservan los codigos canonicos y alias autorizados aunque lleguen con prefijo ROLE_ o espacios, sin crear roles nuevos. La exclusion de soporte de plataforma tambien se mantiene en cuentas mixtas y con prefijo. members.read y communications.read efectivos siguen siendo obligatorios segun la consulta; no se conceden escrituras por la interfaz.

Validacion local:20 pruebas de politica (RED13fallos, GREEN20/20); regresion434 casos,433 aprobados/1omision Windows/0fallos. La UI de produccion con HTTP sintetico paso seis combinaciones390/1440: recepcion canonica/prefijada y soporte mixto, filtros, capacidades de solo lectura, detalle con error/reintento conservando listado y vacio frente a fallo. Build/lint/limites de capas aprobados. No certifica RBAC SQL, comandos CRM o entrega de campañas. La correccion de roles CRM del PR #35 ya esta integrada y desplegada en Azure (portal a2fd663), con CI434/434 aprobado.

```powershell
node --test tests/crmPolicy.test.js
# Despues del build y con Playwright instalado; sin proveedores externos
node scripts/qa-v7-operational.mjs qa-analytics-scope qa-crm-scope
```


### V7: aceptacion de comandos CRM

Se agregan pruebas sobre el comportamiento existente, sin cambiar logica productiva.25 tests de dominio/caso de uso verifican identidad/revision/ambito, respuestas inciertas, corrupcion y recuperacion tras cambio de dia. Dos escenarios de interfaz (390/1440) comprueban confirmacion, doble clic, ACK perdido, recarga y repeticion exacta del intento/cuerpo; cancelacion de tarea historica de miembro trasladado con motivo e historial, y liberacion del intento para otro borrador.

El servidor de prueba simula commit e idempotencia: acredita el comportamiento del cliente, no SQL ni concurrencia de backend. No envia transacciones a Azure. Regresion local459 casos:458 aprobados/1omision Windows/0fallos. CI conserva las evidencias sinteticas; revision/CI final se registran en el PR y ledger. Este incremento solo de QA/documentacion no requiere cambiar el runtime por integrarlo.

```powershell
node --test tests/crmCommands.test.js
node scripts/qa-v7-operational.mjs qa-analytics-scope qa-crm-scope qa-crm-commands
```


### V7: capacidades vigentes de campañas

Un borrador abierto respeta `canManage` vigente de la API: para crear se consulta la capacidad del listado y para otras operaciones, la del detalle. Al pasar a solo lectura se bloquean los campos y la preparación y confirmación de una operación nueva, con una explicación visible. El detalle sigue consultable; no se agregan roles ni permisos.

Un intento incierto conserva su identidad y contenido. La recuperación explícita sigue validándose en el backend; un HTTP 403 conserva el pendiente, sin convertirlo en otra operación ni asumir éxito.

Validación local: fallo de interfaz a 390 px reproducido antes de corregir. Cuatro casos a 390 y 1440 px cubren rechazo definitivo, resultado incierto, audiencia de 0/250/251 socios, cambios no guardados y confirmación cancelada sin POST. Los 24 contratos de campañas están aprobados. Suite completa: 483 casos, 482 aprobados, una omisión en Windows y cero fallos. Build, lint, arquitectura y verificación de artefactos aprobados. Las respuestas HTTP son simuladas: no acreditan consentimiento ni permisos en SQL o entregas reales.

```powershell
node --test tests/campaignContracts.test.js
node scripts/qa-v7-operational.mjs qa-campaign-capabilities
```

Esta corrección se entrega por PR y todavía no está desplegada. Azure conserva el portal `a2fd663` y backend `97c8ae0`; los PR #36 y #49 ya están integrados y solo incorporaban QA y README. Sin servicios nuevos, cobros reales ni ampliación de escala; límite de US$25/mes.

## V7 · operación de convenios corporativos
Membresías incorpora contrato/patrocinador, selección de período y nómina con consentimiento. Conserva Clean Architecture: modelo/puerto/casos de uso, repositorio, adaptador HTTP e inyección; React/MUI consume capacidades del servidor. Confirmación previa, recuperación del mismo intento tras respuesta incierta y aislamiento de sesión/empresa/período. Lectura fallida conserva la nómina y bloquea escrituras hasta actualizar. Pagador no obtiene cobertura automática; no muestra nómina al socio. QA de interfaz sintética10/10 en390/1440px, pruebas de dominio y transporte. Requiere backend V86 compatible; aún sin despliegue. `node scripts/qa-corporate-memberships.mjs` reproduce los casos locales sin proveedores. Documentación común en documentos/GYM-VIP-V7/PLAN_FASE_2_CORPORATIVOS_HTTP_QR.md. Sin pagos reales ni nuevos servicios.

## Portal Azure actualizado · 09/12/2026
PR38 integrado en develop mediante GitHub (merge6e0569b; fuente aprobada65d13fd). El portal está publicado junto a la API existente en https://gymvip-api-pilot.salmonwave-b60d55e2.westus.azurecontainerapps.io/login . Cabecera X-Frontend-Revision exacta, assets/manifiesto CI y rutas API/SPA verificados. Navegador real390/1440 sin desbordamiento ni excepciones, capturas inspeccionadas; login sintético interceptado antes de enviar credenciales. CORS desde Vercel conserva catálogo público y separación administrativa. Requiere APK22 para la proyección corporativa móvil; no equivale a prueba física ni pago real. Sin nuevos recursos/SKU/escala. El artefacto procede de CI aprobado; la documentación posterior no cambia ese binario.

## V7 · pantallas con autenticación y API reales

`scripts/qa-authenticated-administration.mjs` es el runner opt-in entre los repositorios oficiales de backend/frontend. Lo invoca `AuthenticatedScreensAcceptance` desde backend con fixtures PostgreSQL aislados y credenciales exclusivamente sintéticas. Usa los formularios reales, MFA y JWT persistidos, sin inyectar sesiones ni simular respuestas HTTP. Empaqueta la aplicación sin `.env` privados y la sirve en loopback5179 con proxy exclusivo a la API QA; bloquea otros orígenes y verifica CORS directo por navegador.

Comprueba a390/1440px personal de empresa/sede, filtro, datos/permisos del detalle, cancelación, guardado persistido distinto por operador, rechazo a Recepción, contexto explícito de SUPER_ADMIN y cierre de una sesión retirada. Verifica acciones sin tapar y sidebar móvil inert/fuera del foco. Reportes y capturas sintéticos quedan en `node_modules/.cache/gymvip-qa/authenticated-administration/`, con estados RUNNING/FAIL/PASS; no se conservan tokens o contraseñas en evidencias.

Reproducción desde backend, con Java21 y PostgreSQL QA loopback ya configurados: `.\mvnw.cmd test "-Dtest=AuthenticatedScreensAcceptance"`. La guía completa es `gymvip-backend/docs/administrative-acceptance.md`. La ejecución integrada es explícita: el CI frontend valida sintaxis, pruebas, arquitectura, build y sus regresiones UI simuladas; no se presenta como ejecución del backend real. Las evidencias locales se registran separadamente antes del PR. Este incremento no modifica pantallas productivas, infraestructura, pagos reales ni el artefacto Azure existente.

## Personal · errores de consulta y recuperación

La nómina distingue una consulta rechazada o fallida de una respuesta correcta sin coincidencias. El historial mantiene su propio error y reintento aunque también falle la nómina. Si solo falla auditoría, la nómina sigue utilizable; un error de un comando no cambia su contador a «no disponible». Los avisos de carga fallida permanecen hasta reconsultar correctamente, independientemente del cierre de alertas de acciones.

`node scripts/qa-staff-load-failures.mjs` reproduce errores HTTP 403/503, recuperación a lista vacía o con datos, fallos simultáneos y acciones rechazadas a390/1440px. Arranca Vite exclusivamente en loopback, sin `.env` privados; `QA_BASE_URL` permite usar un preview HTTP local ya iniciado. El CI lo ejecuta sobre su build de producción y conserva evidencias en `node_modules/.cache/gymvip-qa/staff-load-failures/`. Usa sesiones y respuestas sintéticas: no acredita permisos SQL, navegación Azure ni entregas externas.

La aceptación manual en Azure detectó una cuenta importada ADMIN_EMPRESA sin empresa asignada. Su dato operativo se reparó con autorización previa, sin ampliar el rol ni asignar una sede arbitraria; la sesión anterior fue revocada. Tras reautenticar manualmente, se recorrieron los apartados con la cuenta reparada; la lectura no equivale a comprobar todos los comandos. Registro central: `documentos/GYM-VIP-V7/ACEPTACION_AZURE_ADMIN_EMPRESA_2026-12-09.md`. Esta corrección de interfaz se entrega por PR; no se atribuye al binario Azure vigente hasta su publicación verificada. Sin cobros reales ni recursos nuevos; límite US$25/mes.

## Identidad autenticada y entrenamiento

La revisión posterior con la cuenta de empresa recorrió los treinta apartados del menú en Azure. Se distinguieron consultas vacías, falta de selección de sede y fallos de interfaz. La lectura no acredita compras, altas, envíos o importaciones completas.

El portal trata `/login` como entrada al destino autorizado cuando ya existe sesión. La hidratación desde `GET /auth/me` conserva empresa y sede de la misma cuenta/token; la edición visual del perfil sigue sin modificar ámbito, roles ni credenciales. Para cuentas heredadas, el contexto puede recuperar la empresa de una sede seleccionada desde la API autorizada; SUPER_ADMIN conserva la selección explícita de empresa. Clases usa claves distintas para espacios y reservas, evitando paneles duplicados durante las actualizaciones.

Reproducción UI: primero `node scripts/build-azure-portal.mjs`, después `node scripts/qa-identity-navigation.mjs`. El runner sirve el paquete saneado en loopback; CI usa `QA_BASE_URL` para su preview del build de producción. Doce casos a390/1440 comprueban login, tipo de negocio cargado, panel único con recargas, cuenta heredada, SUPER_ADMIN sin selección implícita y una respuesta tardía tras cambiar de cuenta. Usa respuestas/sesiones sintéticas y bloquea otros orígenes; conserva resultados y capturas en `node_modules/.cache/gymvip-qa/identity-navigation/`. Pruebas de dominio: `node --test tests/authenticatedEntry.test.js tests/ownProfileSession.test.js`. Registro central y límites: `documentos/GYM-VIP-V7/PLAN_CORRECCION_IDENTIDAD_Y_ENTRENAMIENTO.md`. Identidad y entrenamiento se integraron por PR41 y se publicaron en Azure como frontend9e1facb/backend52a9751. Sus64archivos públicos y CORS se verificaron; la aceptación autenticada posterior quedó bloqueada por el control del navegador.

## Cantidades del catálogo por sede

La tabla consulta `currentStock` en la lectura autorizada de existencias por sede, únicamente con `supplements.stock.read`. Conserva cero como cantidad válida y distingue carga/error/ausencia de datos; un fallo no elimina productos ni precios. El snapshot está ligado a la cuenta, empresa y sede; un cambio descarta respuestas anteriores. La columna Sede muestra la sede consultada, sin asumir Sede Central. El panel de entradas separa el error de consulta del inventario vacío y admite reintento; reconsultar cantidades también actualiza el panel. El servidor sigue validando precio, stock y reservas al comprar.

El ajuste de cantidades se integró por PR42 y se publicó en Azure como frontend5946829, conservando el mismo código productivo de API. Los64archivos, rutas, salud y CORS se contrastaron contra el artefacto aprobado. La aceptación autenticada posterior permanece pendiente porque el navegador local no está disponible en este chat.

### Contrato de lectura de existencias

La capa de datos valida los campos requeridos de detalle, lista de sede y alertas antes de entregarlos a la interfaz: identidad y nombre presentes, cantidad entera segura no negativa y lista sin identidades repetidas. El detalle debe corresponder al producto solicitado. Cero sigue siendo válido; texto numérico, datos truncados o cantidades inválidas producen error recuperable. Se conservan los demás campos recibidos; no cambian permisos, movimientos, pagos ni cálculo de stock.

Pruebas: `node --test tests/stockResponseContracts.test.js tests/ordersAndStockApi.test.js` y `node scripts/qa-catalog-stock.mjs` después del build saneado. El escenario de snapshot inválido comprueba también que el formulario de entradas no reciba cantidades inválidas. Este refuerzo es posterior a PR42 y se entrega por un nuevo PR; no se incluye en la publicación5946829. Registro central: `documentos/GYM-VIP-V7/PLAN_CONTRATO_LECTURA_STOCK.md`.

El runner `node scripts/qa-corporate-memberships.mjs` espera de forma acotada el estado deshabilitado de Retirar nominación tras un error de consulta, conserva la aserción de bloqueo y verifica cero retiradas registradas antes de recuperar la lectura. Usa contratos y escrituras sintéticos; no sustituye autorización del backend ni una prueba de intento de acción real.

`node scripts/qa-catalog-stock.mjs` usa el build saneado local o `QA_BASE_URL` HTTP loopback, con sesiones/HTTP sintéticos y otros orígenes bloqueados. Comprueba cantidades, cero, fallo parcial, snapshot inválido, permisos y respuesta tardía al cambiar de sede a390/1440. No realiza compras ni modifica Azure. CI conserva evidencias en `node_modules/.cache/gymvip-qa/catalog-stock/`. Registro central: `documentos/GYM-VIP-V7/PLAN_STOCK_CATALOGO_POR_SEDE.md`.
