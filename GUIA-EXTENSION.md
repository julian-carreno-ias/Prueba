# Guía de extensión: `POST /liquidaciones/{id}/anulacion`

Guía para que otra persona agregue la anulación de una liquidación siguiendo la arquitectura actual
(dominio → servicio → persistencia → api). No está implementado.

## 1. Contrato propuesto
```
POST /ab/service/liquidaciones/{id}/anulacion
Authorization: Bearer <PC_TOKEN_PORTAL>
Idempotency-Key: <uuid>
{ "motivo": "ERROR_DIGITACION" | "SERVICIO_NO_PRESTADO" | "DUPLICADA" }
```
| Respuesta | Cuándo |
|---|---|
| 200 + liquidación | Anulada (o ya estaba anulada: idempotente) |
| 400 | Motivo inválido o Idempotency-Key ausente |
| 401 | Token inválido |
| 404 | No existe |
| 409 `PAGO_REALIZADO` | El pago está PAGADO: se requiere devolución, no anulación |

## 2. Reglas de negocio
- Solo se anula una liquidación VIGENTE; anular una ANULADA devuelve 200 sin cambios.
- PAGADO no se anula (409). EMITIDO o PENDIENTE: se anula y el cupón debe cancelarse en el SRE.
- Una liquidación ANULADA deja de contar para los topes: `Liquidacion.CuentaParaTopes` ya excluye estados
  no vigentes; verificar que siga así y agregar una prueba.
- Una notificación PAGADO que llegue después de anular debe registrarse (el dinero entró) y generar alerta.

## 3. Pasos por capa
1. **Dominio** (`dominio/`): agregar `MotivoAnulacion` (enum) y una función pura
   `ReglasAnulacion.puedeAnular(l) : ResultadoAnulacion` con las reglas de arriba. Pruebas en `gtest/.../dominio`.
2. **Modelo**: agregar a `Liquidacion_Ext.eti` las columnas `MotivoAnulacion` (typekey del nuevo typelist
   `MotivoAnulacion_Ext.tti`) y `FechaAnulacion`. El hook pre-commit sube `extensions.properties`. Agregar los
   archivos nuevos a las excepciones del `.gitignore`.
3. **Puerto** (`servicio/RepositorioPagosCompartidos`): `anular(id, motivo) : Liquidacion` con bloqueo optimista
   (igual que `registrarLiquidacion`). Implementarlo en `RepositorioGuidewire` y `RepositorioEnMemoria`.
4. **Servicio**: `AnulacionService.anular(id, motivo, llave)` que devuelve un `ResultadoAnulacion` con un enum
   `Tipo` (ANULADA, YA_ANULADA, NO_ENCONTRADA, PAGO_REALIZADO), como `ResultadoLiquidar`.
5. **SRE**: si había cupón emitido, cancelarlo. El contrato 4.2 no define cancelación: confirmar con el SRE.
   Mientras tanto, dejarlo como tarea pendiente (mismo patrón que `ReintentoCuponesPlugin`).
6. **API**: en `LiquidacionesServlet`, enrutar `POST /{id}/anulacion` (hoy solo existen POST raíz y GET por id);
   validar el cuerpo en un `ValidadorAnulacion`; serializar con `JsonLiquidacion`.
7. **Logs**: solo id, motivo y resultado; nunca documento, nombre ni servicio.

## 4. Pruebas mínimas
- Anular VIGENTE con pago PENDIENTE → 200 y deja de contar para topes (siguiente liquidación del mismo evento cobra más).
- Anular dos veces → 200 sin cambios.
- Anular PAGADO → 409.
- Id inexistente → 404; token inválido → 401.
- Notificación PAGADO después de anular → se registra y se alerta.

## 5. Documentación
Agregar el endpoint y el curl al README, y la decisión (por qué 409 y no devolución automática) a DECISIONES.md.
