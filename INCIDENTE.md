# Análisis del incidente del 17-nov-2026 (degradación de recaudo tras el despliegue 4.2.0)

## Resumen
Tras desplegar la versión 4.2.0, cada notificación del SRE tardaba ~1,38 s en buscar su liquidación porque
la referencia del cupón se enlazaba como **NUMBER** contra una columna **VARCHAR**: Oracle aplicaba una
conversión implícita sobre la columna, no podía usar el índice único y hacía TABLE ACCESS FULL sobre
46,8 millones de filas. Cuando el SRE salió de mantenimiento y envió en ráfaga 168.402 notificaciones
acumuladas (~250/s), la CPU de la base llegó al 100 %, se agotó el pool de conexiones (compartido con
`/liquidaciones`) y las respuestas superaron 3 s, lo que disparó 41.870 reintentos del SRE que
agravaron la carga. El rollback a 4.1.3 restableció el plan (INDEX UNIQUE SCAN, ~1 ms).

## Cronología
| Hora (aprox.) | Evento |
|---|---|
| Despliegue 4.2.0 | Cambia el tipo con el que se enlaza la referencia del cupón (texto → número). Sin alarma: con tráfico normal la lentitud no se nota. |
| Ventana de mantenimiento del SRE | El SRE acumula 168.402 notificaciones. |
| Fin del mantenimiento | Ráfaga de ~250 notificaciones/s. Latencia por notificación 1,38 s; CPU de BD 100 %. |
| +minutos | Pool agotado; `/liquidaciones` empieza a fallar (comparte pool). Respuestas > 3 s → el SRE reintenta (41.870 reintentos). |
| Mitigación 1 | Se escalan instancias → empeora (más conexiones, ORA-00018: sesiones agotadas). |
| Mitigación 2 | Se agranda el pool → empeora (más consultas completas en paralelo). |
| Mitigación 3 | Se pausan las notificaciones → CPU baja a 21 %: la carga venía de ese flujo. |
| Rollback a 4.1.3 | Plan con INDEX UNIQUE SCAN (~1 ms). Se reanudan notificaciones y el atraso se drena. |

## Hipótesis descartadas
| Hipótesis | Por qué se descartó |
|---|---|
| El SRE estaba lento | El SRE respondía en 238 ms; el tiempo se iba en nuestra base. |
| Faltaban instancias | Escalar empeoró y produjo ORA-00018: el cuello era la base, no el cómputo. |
| Pool pequeño | Agrandarlo empeoró: más consultas costosas simultáneas. |
| Volumen puro | La 4.1.3 atendía 231 notificaciones/s con 41 % de CPU: el volumen era manejable con el plan correcto. |

La prueba decisiva fue pausar notificaciones (CPU a 21 %) y comparar el plan de ejecución entre 4.1.3 y 4.2.0.

## Causa raíz
Cambio de tipo en el enlace del parámetro de la referencia del cupón (VARCHAR comparado con NUMBER),
que invalidó el índice único. Factores que lo convirtieron en incidente:
1. Sin prueba de plan de ejecución ni de contrato que fijara la referencia como texto.
2. Pool compartido entre el flujo de notificaciones y el de liquidaciones (sin aislamiento).
3. Respuestas lentas → reintentos del SRE (amplificación).

## Problemas secundarios encontrados
- **Cupones duplicados (INC-9127):** dos cupones con la misma llave de idempotencia; la emisión no era idempotente frente a reintentos.
- **Estados regresivos (INC-9124 y otros 1.214 casos):** ganaba la última notificación recibida, así que un VENCIDO tardío pisaba un PAGADO.
- **Datos personales en logs:** el nivel DEBUG registraba documento y nombre.
- **Concepto del cupón con el servicio prestado:** dato de salud visible en el extracto bancario.

## Impacto
- Recaudo detenido durante la ráfaga; liquidaciones nuevas fallando por el pool compartido.
- 1.214 pagos mostrados como VENCIDO estando PAGADOS (cobros indebidos potenciales).
- Cupones duplicados (riesgo de doble cobro).
- Exposición de datos personales y de salud (Ley 1581).

## Prevención (implementada en esta solución)
| Medida | Dónde |
|---|---|
| Referencia siempre texto de 12 dígitos, también si llega como número en el JSON; columna `varchar(12)` con índice único | `LectorNotificacionSre`, `Liquidacion_Ext.liq_ref_ux`, `ContratoSreTest` |
| PAGADO es terminal; VENCIDO no lo pisa; repetidas son idempotentes | `TransicionEstadoPago`, `NotificacionService` |
| Emisión idempotente: referencia guardada antes de llamar al SRE, 409 = éxito, reintentos con la misma referencia | `LiquidacionService`, `EmisorCupones` |
| Llave de idempotencia única por IPS + hash del cuerpo | índice `liq_idem_ux` |
| Notificación: trabajo mínimo y respuesta rápida (1 consulta por índice, 1 actualización) | `NotificacionesSreServlet` |
| Tiempo máximo y limitador de tasa hacia el SRE; reintento en segundo plano | `SreHttpClient`, `LimitadorTasa`, `ReintentoCuponesPlugin` |
| Logs sin documento, nombre, diagnóstico ni servicio; concepto genérico | `ReglasCupon`, logs de integración |
| Documento y nombre cifrados en reposo | `CifradorCampos` |

## Prevención recomendada (fuera del alcance del código)
- Revisar el plan de ejecución de las consultas críticas en el pipeline (prueba con volumen realista).
- Pools separados para notificaciones y liquidaciones; limitar la concurrencia del endpoint de notificaciones.
- Alarmas sobre la latencia p95 del endpoint de notificaciones y la CPU de BD, no solo sobre errores.
- Acordar con el SRE una ráfaga máxima al salir de mantenimiento y reintentos con espera exponencial.
