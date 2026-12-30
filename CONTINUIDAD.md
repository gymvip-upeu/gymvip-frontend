# Continuidad · GYMVIP · portal administrativo

**Corte documental:** 28 de diciembre de 2026. **Estado general:** Candidato de entrega.

Portal Vite/React para la operación autenticada de gimnasios y la administración multiempresa.

## Punto de partida

- **Carpeta principal.** `antigravity/m19-template-storage-isolation` en `e39ea7d`, con `graphify-out/` sin seguimiento.
- **Base con el avance citado.** Usar la rama anterior para el aislamiento local. Para el ensayo integral, emparejar con backend y Comunicaciones de Fase V.
- Las referencias Git son las observadas localmente al preparar esta entrega. Las pruebas corresponden al commit y al ambiente indicados en los informes.

## Estado por frente

| Estado | Frente | Trabajo realizado y evidencia |
| --- | --- | --- |
| Completado en QA | Borradores, vistas previas y reportes | `ba8ad9f`, `4347f41`, `8c93f82` y `e39ea7d` aíslan almacenamiento por usuario, empresa y sede. Alertas vistas ya disponían de ámbito. El dossier registra 513 PASS, 0 FAIL y 1 SKIP por symlink en Windows. |
| Completado en QA | Build | Lint 0/0, build y postbuild exit 0 con comprobación de que los source maps no se publican. |
| En validación | Aceptación administrativa | Quedan lectura, permisos efectivos, accesibilidad y latencia autenticada de los recorridos V7. |

## Roadmap para retomar

1. **P0.** Recorrer con dos identidades y dos sedes los cambios de empresa/sede, reabrir reportes y editar plantillas. Confirmar que cada usuario solo recupera su borrador y vista previa.
2. **P0.** Conectar backend y Comunicaciones candidatos y probar historial, reservas, roles, reportes y administración multisede.
3. **P1.** Completar QA visual y de teclado de CRM, agenda y campañas, registrar latencia y repetir tests, lint y build.

## Verificación y referencias

`npm test`, `npm run lint`, `npm run build`. Ver la [matriz V7](../documentos/GYM-VIP-V7/MATRIZ_CONTINUIDAD_ROADMAP.md).

- [Dossier de entrega del 27 de diciembre](../../../AcostaDev-Auditoria/2026-12-23/ACOSTADEV_HANDOVER_2026-12-27/04_GYMVIP.md)
- [Fase V de Codex](../../codex-worktrees/RESULTADO_CODEX_FASE_V_DESARROLLO_FUNCIONAL_28D.md) · [Backlog con criterios de aceptación](../../codex-worktrees/CODEX_BACKLOG_VIVO.md) · [Índice de continuidad](../../CONTINUIDAD_PROYECTOS.md)

**Escala.** No iniciado = trabajo pendiente sin implementación registrada. En inicio = análisis, diseño o prototipo. En desarrollo = implementación parcial. Desarrollo avanzado = funciones principales implementadas con pruebas focalizadas. En validación / candidato de entrega = revisión identificada con evidencia y aceptación pendiente. Completado = alcance descrito con criterio de cierre aprobado. Bloqueado señala una dependencia concreta.
