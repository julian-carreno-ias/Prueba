# Registro de decisiones — DS-BE-20261119-qk2n
Inicio: 14:00 · Fin de la Parte 1: 15:10 · Fin: <hora>

## Supuestos
| # | Supuesto | Por qué lo asumí | Qué cambiaría si es falso |
|---|---|---|---|
| S1 | Una solicitud sin cobertura responde 201 con estado RECHAZADA y se guarda. | El contrato de POST /liquidaciones lista RECHAZADA dentro de la respuesta 201 y no define otro código. | Responder 422 sin guardar; el portal tendría que tratar el rechazo como error. |
| S2 | La cuota moderadora es fija por liquidación: no se multiplica por la cantidad. | El glosario la define como "valor fijo por rango"; el copago sí dice "tarifa por cantidad". | Multiplicar en `CalculadoraPagoCompartido` y ajustar una prueba. |
| S3 | El tope por evento se aplica a (afiliado, eventoId). | El eventoId lo asigna cada IPS: dos IPS podrían usar el mismo código para afiliados distintos. | Si el eventoId fuera único en todo el país, bastaría con eventoId (el resultado no cambia mientras no haya choques). |
| S4 | El año del tope anual es el de la fecha de servicio, no el de la fecha de liquidación. | Lo dice el glosario ("según la fecha del servicio"). | — |
| S5 | La misma Idempotency-Key con un cuerpo distinto responde 422 `IDEMPOTENCY_KEY_REUSADA`. | El contrato no define el caso; 422 es la convención usual y no se confunde con 400 (cuerpo inválido). | Cambiar el código en `LiquidacionesServlet`. |
| S6 | La Idempotency-Key es única por IPS (codigoIps + llave). | Es un UUID que genera el portal; acotarla por IPS evita que una IPS lea la liquidación de otra por choque de llaves. | Índice único solo sobre la llave. |
| S7 | Los valores por rango de la tabla 2026 se aplican a cualquier fecha de servicio. | El enunciado solo trae valores 2026. | Tabla de valores por año (ver D-05). |
| S8 | El diagnóstico CIE-10 se valida pero no se guarda. | Ninguna regla lo usa y es dato sensible (Ley 1581): lo que no se guarda no se puede filtrar. | Guardarlo cifrado (columna nueva + llave en variable de entorno). |
| S9 | Formato CIE-10 aceptado: letra + 2 dígitos + subcategoría opcional (`K80`, `K80.2`, `S7200`). | Formato estándar de la clasificación. | Ajustar `PATRON_CIE10`. |
| S10 | Una notificación de una referencia desconocida responde 200. | El SRE reintenta todo lo que no sea 2xx durante 24 h; un 404 solo generaría tráfico inútil. Queda en el log. | Responder 404 y aceptar los reintentos. |
| S11 | `X-Sre-Fecha` viene en ISO-8601 y se acepta con un desfase de ±5 min. | El enunciado no da el formato; la ventana evita repetir notificaciones capturadas. | Cambiar el parser en `FirmaSre`. |
| S12 | Un beneficiario sin cotizante registrado no tiene cobertura. | Es un dato inconsistente: fallar cerrado es más seguro que cobrar con un rango equivocado. | Usar el rango propio del beneficiario. |
| S13 | El token del portal es un secreto estático compartido. | El enunciado excluye proveedores reales de autenticación. | Validar un JWT del proveedor de identidad. |
| S14 | Una liquidación con copago 0 por tope alcanzado queda con tipoCobro COPAGO, valorCobro 0 y estadoPago NO_APLICA. | El glosario: "si se alcanza un tope, el copago es el saldo disponible, aunque sea 0" y NO_APLICA es "pago compartido 0". | — |

## Decisiones

### D-01 Construir el servicio dentro de Guidewire ContactManager, en Gosu
- **Tema:** stack
- **Contexto:** el enunciado deja libre el lenguaje y el marco; el equipo mantiene ContactManager en Gosu.
- **Alternativas consideradas:** (a) Gosu dentro de ContactManager: mismo stack, despliegue y monitoreo que el equipo ya opera, pero arranque pesado y difícil de ejecutar fuera de un entorno Guidewire. (b) Microservicio aparte (Spring Boot o Node): fácil de ejecutar para cualquiera, pero agrega un stack nuevo que operar.
- **Decisión:** (a).
- **Por qué:** el servicio vive con el resto de la plataforma del equipo y reutiliza su modelo de datos, transacciones, plugins y pruebas GUnit.
- **Consecuencias y trade-offs:** quien evalúe necesita el entorno de ContactManager (JDK 1.7, Ant 1.8.2) para ejecutarlo; Java 1.7 obliga a usar `java.util.Date` y Gson 2.2.1.
- **Dónde se ve:** `configuration/gsrc/sura/ab/pagoscompartidos/`.

### D-02 Capas: dominio puro, servicio, puerto de repositorio, API
- **Tema:** arquitectura
- **Contexto:** las reglas de liquidación son lo que más cambia y lo que más hay que probar.
- **Alternativas consideradas:** (a) Reglas dentro del servlet o en enhancements de las entidades: menos clases, pero las pruebas necesitan base de datos y servidor. (b) Dominio sin dependencias de Guidewire + interfaz `RepositorioPagosCompartidos`: más clases, pero las reglas se prueban en milisegundos.
- **Decisión:** (b). `dominio/` no conoce entidades; `persistencia/RepositorioGuidewire` traduce entidades a dominio.
- **Por qué:** las pruebas corren con `@RunLevel(NONE)` y un repositorio en memoria; las reglas se leen sin ruido de infraestructura.
- **Consecuencias y trade-offs:** hay que mantener la traducción entidad ↔ dominio; `RepositorioGuidewire` no tiene prueba unitaria (ver "Lo que dejé fuera").
- **Dónde se ve:** `dominio/`, `servicio/RepositorioPagosCompartidos.gs`, `gtest/.../servicio/RepositorioEnMemoria.gs`.

### D-03 Endpoints como servlets Gosu registrados en `servlets.xml`
- **Tema:** diseño
- **Contexto:** el contrato es REST con JSON; ContactManager expone por defecto servicios SOAP (WS-I).
- **Alternativas consideradas:** (a) Servicios web WS-I: generados por la plataforma, pero SOAP no cumple el contrato. (b) `GosuServlet` con `@Servlet`, como `WebserviceServlet` y `JsonRpcServlet` del proyecto: control total de rutas, códigos y encabezados.
- **Decisión:** (b), en `/ab/service/liquidaciones` y `/ab/service/recaudo/notificaciones`.
- **Por qué:** es el mecanismo que el proyecto ya usa para HTTP no SOAP y permite responder exactamente los códigos del contrato.
- **Consecuencias y trade-offs:** el enrutamiento y el JSON se hacen a mano (Gson); no hay framework de validación.
- **Dónde se ve:** `api/LiquidacionesServlet.gs`, `api/NotificacionesSreServlet.gs`, `config/servlet/servlets.xml`.

### D-04 Tres entidades `_Ext` con typelists; el id de negocio va en PublicID
- **Tema:** datos
- **Contexto:** las tres entidades del enunciado; ids de negocio como `AF-01` y `LQ-0001`.
- **Alternativas consideradas:** (a) Columnas varchar para tipos y estados: simple, pero acepta cualquier texto. (b) Typelists: valores cerrados validados por la plataforma. Para el id: columna nueva o PublicID, que ya es único e indexado.
- **Decisión:** typelists para todos los enumerados y PublicID para el id de negocio. Sin entidades extra: idempotencia y referencia del cupón son columnas de la liquidación.
- **Por qué:** sigue la convención `_Ext` del proyecto; el enunciado pide no agregar entidades.
- **Consecuencias y trade-offs:** cada cambio de modelo sube `version` en `extensions.properties` (hook pre-commit) y obliga a reiniciar. Guidewire no admite una referencia cíclica `Afiliado_Ext → Afiliado_Ext` ni nombres de índice de más de 18 caracteres (lo detectó la validación de metadatos al correr las pruebas): el cotizante se guarda como `CotizanteId` (texto con el PublicID), sin integridad referencial en la base; la coherencia la garantiza la carga de datos.
- **Dónde se ve:** `config/extensions/entity/*_Ext.eti`, `config/extensions/typelist/*_Ext.tti`.

### D-05 Valores por rango en código (enum), no en tabla
- **Tema:** diseño
- **Contexto:** valores 2026 de cuota moderadora, porcentaje y topes por rango.
- **Alternativas consideradas:** (a) Tabla de base de datos: se cambia sin desplegar, pero agrega una entidad y una consulta por solicitud. (b) Enum `RangoSalarial`: cero consultas y valores revisados en cada cambio, pero cambiar el año exige desplegar.
- **Decisión:** (b), con el porcentaje en "por mil" (11,5 % = 115).
- **Por qué:** cambian una vez al año; el enunciado pide no agregar entidades; "por mil" permite calcular con enteros y truncar sin errores de punto flotante.
- **Consecuencias y trade-offs:** el cambio de año requiere desplegar; para soportar varios años habría que indexar por año (supuesto S7).
- **Dónde se ve:** `dominio/RangoSalarial.gs`.

### D-06 Cálculo en enteros con producto en `long` y truncamiento
- **Tema:** diseño
- **Contexto:** "valores en pesos enteros; el copago se trunca al peso".
- **Alternativas consideradas:** (a) `double`: errores de redondeo (48.000 × 0,173). (b) `BigDecimal`: exacto pero verboso. (c) Enteros con porcentaje por mil y división entera: exacto y simple.
- **Decisión:** (c). El producto valor × por mil se hace en `long` porque 6.400.000 × 30 × 230 desborda un `int`.
- **Por qué:** exacto, y truncar es la división entera para valores positivos.
- **Consecuencias y trade-offs:** el porcentaje debe tener a lo sumo un decimal (cumple con la tabla 2026).
- **Dónde se ve:** `CalculadoraPagoCompartido.copagoConTopes`, prueba `testCopagoDeTreintaUnidadesNoDesborda`.

### D-07 Topes calculados y guardados en la misma transacción, serializada por afiliado
- **Tema:** datos
- **Contexto:** tres instancias; dos solicitudes simultáneas del mismo beneficiario podrían leer el mismo acumulado y superar el tope.
- **Alternativas consideradas:** (a) Leer y guardar sin control: simple, pero permite superar el tope. (b) `SELECT ... FOR UPDATE` sobre el afiliado: bloqueo pesimista, que el API de consultas de Guidewire no expone de forma directa. (c) Bloqueo optimista: modificar la fila del afiliado (`ContadorLiquidaciones`) en la misma transacción; si otra la confirmó antes, falla por versión y se reintenta con los acumulados nuevos.
- **Decisión:** (c), con hasta 3 intentos.
- **Por qué:** usa el control de versión nativo de Guidewire y no bloquea a otros afiliados; las solicitudes simultáneas del mismo afiliado son raras.
- **Consecuencias y trade-offs:** una escritura extra por liquidación; en contención alta se reintenta.
- **Dónde se ve:** `RepositorioGuidewire.registrarLiquidacion`.

### D-08 Idempotencia con índice único (codigoIps, llave) y hash del cuerpo
- **Tema:** patrón
- **Contexto:** el portal reenvía hasta 2 veces con la misma llave; en el incidente una misma llave produjo dos cupones (INC-9127) porque dos instancias procesaron el reenvío.
- **Alternativas consideradas:** (a) Caché en memoria: no funciona con 3 instancias sin afinidad. (b) Tabla aparte de idempotencia: agrega una entidad. (c) Columnas en la liquidación + índice único: la base de datos garantiza una sola fila por llave entre todas las instancias.
- **Decisión:** (c). Se guarda el SHA-256 del cuerpo para detectar la misma llave con otro cuerpo (422) sin guardar el cuerpo.
- **Por qué:** la unicidad la garantiza la base de datos, no la memoria de una instancia.
- **Consecuencias y trade-offs:** si dos instancias chocan, la segunda falla en el índice y devuelve la liquidación de la primera.
- **Dónde se ve:** `Liquidacion_Ext.eti` (`liq_idem_ux`), `LiquidacionService.liquidar`.

### D-09 La referencia del cupón es texto de 12 dígitos en todo el camino
- **Tema:** rendimiento
- **Contexto:** causa raíz del incidente: la versión 4.2.0 enlazó la referencia como NUMBER, Oracle convirtió la columna y dejó de usar el índice único (TABLE ACCESS FULL sobre 46,8 M de filas, 1,38 s por notificación).
- **Alternativas consideradas:** (a) Columna numérica: obligaría a migrar 46,8 M de filas y perdería ceros a la izquierda. (b) Texto en la columna, en el dominio y al leer el JSON (aunque llegue como número).
- **Decisión:** (b). `LectorNotificacionSre` convierte la referencia a texto y valida 12 dígitos; el repositorio la busca como `String`.
- **Por qué:** mantiene el índice `INDEX UNIQUE SCAN` (1 ms en el log de las 07:21:03).
- **Consecuencias y trade-offs:** ninguna relevante.
- **Dónde se ve:** `Liquidacion_Ext.eti` (`liq_ref_ux`), `LectorNotificacionSre`, prueba `testReferenciaComoNumeroSeLeeComoTextoExacto`.

### D-10 PAGADO es terminal y las notificaciones son idempotentes
- **Tema:** diseño
- **Contexto:** el SRE no garantiza orden y reintenta 24 h; la 4.1.3 dejaba "el último estado recibido" y 1.214 liquidaciones pagadas quedaron VENCIDO.
- **Alternativas consideradas:** (a) Último estado recibido: el error del incidente. (b) Ordenar por `fechaEvento`: depende del reloj del SRE y no resuelve un VENCIDO posterior a un pago. (c) Máquina de estados: PAGADO no cambia; un PAGADO tardío sí se aplica sobre VENCIDO.
- **Decisión:** (c), evaluada dentro de la transacción que actualiza la fila.
- **Por qué:** el glosario dice "un cupón pagado no cambia de estado"; así el resultado no depende del orden de llegada.
- **Consecuencias y trade-offs:** un VENCIDO legítimo después de un pago revertido por el banco no existe en este contrato.
- **Dónde se ve:** `dominio/TransicionEstadoPago.gs`, `RepositorioGuidewire.cambiarEstadoPago`.

### D-11 Notificaciones procesadas dentro de la petición
- **Tema:** arquitectura
- **Contexto:** hasta 250 notificaciones/s después de un mantenimiento; el SRE reintenta si no recibe 2xx en 3 s.
- **Alternativas consideradas:** (a) Guardar la notificación y procesarla en segundo plano: absorbe picos, pero agrega una tabla y un proceso. (b) Procesar en la petición: una búsqueda por índice único y una actualización de una fila, del orden de milisegundos.
- **Decisión:** (b).
- **Por qué:** el incidente no fue por volumen sino por el escaneo completo; la 4.1.3, que procesa igual en la petición, atendió 231 notificaciones/s con 41 % de CPU (07:25).
- **Consecuencias y trade-offs:** las notificaciones comparten el pool de conexiones con las liquidaciones (riesgo documentado en RIESGOS.md).
- **Dónde se ve:** `NotificacionService`, `NotificacionesSreServlet`.

### D-12 Firma HMAC sobre los bytes exactos, en tiempo constante y con ventana de tiempo
- **Tema:** seguridad
- **Contexto:** responder 401 si la firma no es válida.
- **Alternativas consideradas:** (a) Volver a serializar el JSON y firmar: cualquier diferencia de espacios rompe la firma. (b) Firmar los bytes recibidos y comparar con `MessageDigest.isEqual`; rechazar fechas fuera de ±5 min.
- **Decisión:** (b).
- **Por qué:** es lo que dice el contrato ("cuerpo exacto recibido"); la comparación constante no filtra la firma por tiempo de respuesta; la ventana impide repetir una notificación capturada.
- **Consecuencias y trade-offs:** requiere relojes sincronizados (NTP).
- **Dónde se ve:** `seguridad/FirmaSre.gs`.

### D-13 Token del portal en variable de entorno; falla cerrada
- **Tema:** seguridad
- **Contexto:** "secretos en variables de entorno".
- **Alternativas consideradas:** (a) Archivo de propiedades: termina versionado. (b) Variable de entorno; si falta, todos los endpoints responden 401.
- **Decisión:** (b). La comparación usa los SHA-256 en tiempo constante.
- **Por qué:** un secreto ausente no debe abrir el servicio.
- **Consecuencias y trade-offs:** el despliegue debe inyectar las variables; los scripts locales definen valores solo de desarrollo.
- **Dónde se ve:** `config/ConfiguracionPagosCompartidos.gs`, `seguridad/ValidadorTokenPortal.gs`.

### D-14 Logs sin datos sensibles
- **Tema:** seguridad
- **Contexto:** la 4.2.0 registraba el cuerpo de las notificaciones (documento, nombre y concepto del pagador).
- **Alternativas consideradas:** (a) Enmascarar campos en cada log: fácil de olvidar. (b) No registrar cuerpos nunca: solo id, referencia, estado, resultado y duración; en errores, solo la clase de la excepción.
- **Decisión:** (b). Los errores de validación nombran el campo, nunca el valor recibido.
- **Por qué:** lo que no se escribe no se filtra.
- **Consecuencias y trade-offs:** diagnosticar exige reproducir con datos de prueba.
- **Dónde se ve:** servlets, `ValidadorSolicitud`, prueba `testErroresNoRepitenElValorRecibido`.

### D-15 Datos semilla con un plugin de arranque y una sola fuente
- **Tema:** datos
- **Contexto:** cargar las filas de la sección 4.1 y usarlas en las pruebas.
- **Alternativas consideradas:** (a) Script SQL: depende del motor y no sirve a las pruebas. (b) Sample data XML de Guidewire. (c) Clase `DatosSemilla` usada por un `IStartablePlugin` (como `SuraSampleDataLoaderPlugin`) y por el repositorio en memoria.
- **Decisión:** (c). Solo carga si la tabla de afiliados está vacía.
- **Por qué:** los casos de prueba y la base usan exactamente los mismos datos.
- **Consecuencias y trade-offs:** el plugin corre en cada arranque (una consulta).
- **Dónde se ve:** `semilla/DatosSemilla.gs`, `semilla/CargadorDatosSemillaPlugin.gs`, `PagosCompartidosSemillaPlugin.gwp`.

### D-16 Pruebas unitarias GUnit con `@RunLevel(NONE)` y repositorio en memoria
- **Tema:** pruebas
- **Contexto:** "pruebas unitarias de cada regla con los casos de la sección 4.1" y un solo comando.
- **Alternativas consideradas:** (a) Pruebas con base H2 (`RunLevel` con base de datos): prueban también la persistencia, pero son lentas. (b) Dominio y servicio con repositorio en memoria: rápidas y deterministas.
- **Decisión:** (b), lanzadas con `.\ejecutar-pruebas.ps1`, que filtra el paquete `sura.ab.pagoscompartidos`.
- **Por qué:** las reglas se prueban en milisegundos y cada caso de la 4.1 tiene su prueba.
- **Consecuencias y trade-offs:** `RepositorioGuidewire` y los servlets se prueban a mano (README) hasta tener pruebas de integración.
- **Dónde se ve:** `configuration/gtest/sura/ab/pagoscompartidos/`.

### D-17 Versionar solo los archivos del reto dentro de `configuration`
- **Tema:** proceso
- **Contexto:** el `.gitignore` excluía `configuration/`, pero la entrega exige el código en el repositorio.
- **Alternativas consideradas:** (a) Versionar `configuration/` completa: cientos de archivos ajenos al reto. (b) Excepciones solo para las rutas del reto.
- **Decisión:** (b).
- **Por qué:** quien revise ve solo lo que se construyó.
- **Consecuencias y trade-offs:** `extensions.properties` (versión del modelo) no queda versionado.
- **Dónde se ve:** `.gitignore`.

## Lo que dejé fuera y por qué
- Integración con el SRE, cupones y prueba de contrato: Parte 2.
- Pruebas automatizadas de los servlets: se prueban a mano con Postman (`postman/`, ver README).
- Anulación de liquidaciones: el enunciado pide solo la guía (Parte 3).

## Si tuviera más tiempo
- Pruebas de integración con base H2 (`@RunLevel(MULTIUSER)`) para los topes concurrentes.
- Valores por rango indexados por año.

## Qué probé y qué no
- Probado (unitario): todas las reglas de la sección 4.3 con los casos de la 4.1, idempotencia, máquina de estados de pago, validación del cuerpo, lectura de la referencia, firma HMAC y token.
- Probado (integración, base H2 con `@RunLevel(MULTIUSER)`): `RepositorioGuidewireTest` lee la semilla, liquida y guarda con secuencia y topes reales, repite con la misma llave y aplica una notificación. Detectó el límite de 26 caracteres del nombre de secuencia.
- No probado automáticamente: los servlets (HTTP); se prueban a mano según el README.
