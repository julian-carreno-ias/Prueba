# Riesgos del servicio de pagos compartidos

| # | Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|---|
| R1 | Ráfaga de notificaciones del SRE tras un mantenimiento satura la base | Alta | Alto | Consulta por índice único sobre texto; respuesta inmediata; recomendado: pool separado y límite de concurrencia. |
| R2 | SRE caído o lento bloquea `POST /liquidaciones` | Media | Alto | Tiempo máximo de 400 ms; la liquidación se guarda primero y queda PENDIENTE; reintento en segundo plano. |
| R3 | Cupón duplicado por reintentos (portal o SRE) | Media | Alto | Idempotency-Key única por IPS; referencia fija antes de llamar; 409 = éxito. |
| R4 | Notificación tardía revierte un pago (VENCIDO después de PAGADO) | Alta | Alto | PAGADO es terminal (`TransicionEstadoPago`). |
| R5 | Superar el límite de 10 sol/s del SRE con 3 instancias | Media | Medio | Limitador de 3/s por instancia (9/s en total). Riesgo residual: si se escala a más instancias hay que bajar `PC_SRE_TASA_POR_INSTANCIA`. |
| R6 | Fuga de datos personales o de salud (logs, concepto, base) | Media | Alto | Logs solo con ids/códigos; concepto genérico; documento y nombre cifrados; diagnóstico no se guarda. |
| R7 | Pérdida o rotación de la llave de cifrado | Baja | Alto | Llave desde variable de entorno/gestor de secretos; formato versionado `v1:` para rotar. Pendiente: proceso de rotación. |
| R8 | Carrera en topes por liquidaciones simultáneas del mismo afiliado | Media | Medio | Bloqueo optimista sobre el afiliado con 3 reintentos. |
| R9 | Firma del SRE reproducida (replay) | Baja | Medio | Ventana de ±5 min y notificaciones idempotentes. Pendiente: guardar `notificacionId` procesados. |
| R10 | Liquidaciones PENDIENTES que nunca se emiten (400/422 del SRE) | Baja | Medio | Quedan sin reintento automático; pendiente: alarma y bandeja de revisión manual. |
| R11 | Reloj desfasado entre instancias invalida firmas | Baja | Medio | Tolerancia configurable `PC_SRE_TOLERANCIA_FIRMA_S`; NTP en servidores. |
