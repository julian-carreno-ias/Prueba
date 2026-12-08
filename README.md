# Servicio de pagos compartidos — Ceiba Salud EPS

Prueba técnica DS-BE-20261119-qk2n. Servicio que liquida la cuota moderadora o el copago de cada
solicitud de las IPS, construido en **Gosu** dentro de **Guidewire ContactManager** (este proyecto).

- Código: [configuration/gsrc/sura/ab/pagoscompartidos/](configuration/gsrc/sura/ab/pagoscompartidos/)
- Pruebas: [configuration/gtest/sura/ab/pagoscompartidos/](configuration/gtest/sura/ab/pagoscompartidos/)
- Modelo de datos: `Afiliado_Ext`, `ServicioSalud_Ext`, `Liquidacion_Ext` en
  [configuration/config/extensions/entity/](configuration/config/extensions/entity/)
- Decisiones y supuestos: [DECISIONES.md](DECISIONES.md)

## Requisitos

Entorno de ContactManager de la sección [Instalación del entorno](#instalación-del-entorno):
JDK 1.7, Ant 1.8.2 y `JAVA_HOME` / `ANT_HOME` configurados. No hace falta una base de datos
externa: el modo desarrollo y las pruebas usan H2.

## Probar (un solo comando)

```powershell
.\ejecutar-pruebas.ps1
```

Ejecuta `ant sura.run-unit-tests -Dgunit.test.packages=sura.ab.pagoscompartidos` (solo las pruebas
del reto). Las pruebas corren con `@RunLevel(NONE)`: no necesitan servidor ni base de datos.
Resultado: consola, `C:\tmp\gwlogs\ContactManagerTrainingApp\run-unit-tests.log` y los XML de JUnit
en `..\build\reports\unitarias\raw`.

## Ejecutar

```powershell
.\iniciar-servicio.ps1
```

Levanta el servidor de desarrollo (`ant dev-start`). Al arrancar, el plugin
`PagosCompartidosSemillaPlugin` carga los datos de la sección 4.1 si la tabla de afiliados está
vacía. Base URL: `http://localhost:8280/ab/service`.

Variables de entorno (secretos; el script define valores solo para desarrollo local si no existen):

| Variable | Uso |
|---|---|
| `PC_TOKEN_PORTAL` | Token de servicio del portal de IPS (`Authorization: Bearer ...`) |
| `PC_SRE_SECRETO_NOTIFICACIONES` | Secreto HMAC-SHA256 de las notificaciones del SRE |
| `PC_SRE_TOLERANCIA_FIRMA_S` | Desfase máximo aceptado en `X-Sre-Fecha` (por defecto 300 s) |
| `PC_LLAVE_CIFRADO` | Llave (mín. 16 caracteres) para cifrar documento y nombre en la base |
| `PC_SRE_URL` | URL base del SRE (por defecto `http://localhost:8090/sre/v2`) |
| `PC_SRE_API_KEY` | API key enviada en `X-Api-Key` al SRE |
| `PC_SRE_TIMEOUT_MS` | Tiempo máximo de respuesta del SRE (por defecto 400 ms) |
| `PC_SRE_TASA_POR_INSTANCIA` | Solicitudes/s al SRE por instancia (por defecto 3) |

`iniciar-servicio.ps1` define valores de desarrollo para las que falten.

### Simulador del SRE y prueba de carga (Node, sin dependencias)

```powershell
npm run sre      # SRE simulado en http://localhost:8090/sre/v2
# Variables: SRE_LATENCIA_MS, SRE_PROB_503, SRE_PROB_503_DESPUES, SRE_PROB_DUPLICADA, SRE_DESORDEN=1
# Control: POST http://localhost:8090/control/pagar?referencia=410...  (o /control/vencer)
#          POST http://localhost:8090/control/mantenimiento?activo=1   (activo=0 envía la ráfaga acumulada)
npm run carga    # 300 sol/min durante 60 s contra POST /liquidaciones; resultado en resultado/
```

Documentos: [DECISIONES.md](DECISIONES.md), [INCIDENTE.md](INCIDENTE.md), [RIESGOS.md](RIESGOS.md),
[GUIA-EXTENSION.md](GUIA-EXTENSION.md).

## Endpoints

| Método y ruta | Auth | Respuestas |
|---|---|---|
| `POST /liquidaciones` | Bearer + `Idempotency-Key` (UUID) | 201, 400, 401, 404, 422 (llave reusada con otro cuerpo) |
| `GET /liquidaciones/{id}` | Bearer | 200, 401, 404 |
| `POST /recaudo/notificaciones` | Firma `X-Sre-Fecha` + `X-Sre-Firma` | 200, 400, 401 |

**Postman sin iniciar sesión:** pegar en la barra de URL los curl de
[postman/curl-pagos-compartidos.md](postman/curl-pagos-compartidos.md).

**Postman con sesión:** importar [postman/pagos-compartidos.postman_collection.json](postman/pagos-compartidos.postman_collection.json)
y ejecutarla en orden (*Run collection*). Cada petición trae sus verificaciones; las notificaciones
del SRE se firman solas con un script previo a la petición.

Ejemplos (PowerShell, con el servidor arriba):

```powershell
$h = @{ Authorization = "Bearer token-portal-local"; "Idempotency-Key" = [guid]::NewGuid().ToString() }
$body = '{"afiliadoId":"AF-07","codigoServicio":"903841","cantidad":1,"eventoId":"EV-9001","fechaServicio":"2026-12-10","codigoIps":"IPS-0231","diagnosticoCie10":"E78.5"}'
Invoke-RestMethod -Method Post -Uri http://localhost:8280/ab/service/liquidaciones -Headers $h -Body $body -ContentType "application/json"
# -> valorCobro 1000: AF-07 ya lleva 654.000 de copagos en 2026 y el tope anual del rango A es 655.000

Invoke-RestMethod -Uri http://localhost:8280/ab/service/liquidaciones/LQ-0003 -Headers @{ Authorization = "Bearer token-portal-local" }

.\notificacion-sre.ps1 -Referencia 410020176630 -Estado VENCIDO
# -> {"resultado":"IGNORADA"}: LQ-0003 está PAGADO y un cupón pagado no cambia de estado
```

---

## Instalación del entorno


1. Descargar Software
1. Configurar Variables de entorno
1. Hacer Pull del repositorio de Git del modulo requerido
1. Hacer checkOut de las librerías compartidas y de la ruta escritura
1. Ejecutar script de configuración local


## Descargar Software ##
### Herramientas ###

	Java
	Ant
	Tortoise
	Maven
	SourceTree
Si necesita conocer las rutas estandar de instalacion de clic [aqui](https://www.somossura.com/sites/negocio/seguros/core-seguros/_layouts/15/WopiFrame.aspx?sourcedoc=/sites/negocio/seguros/core-seguros/ArquitecturaeInfraestructura/SUGW%20ARQ%20Estandar%20Local.xlsx&action=default)

## Binarios ##
	
		Claim
		Billing
		Policy
		ContactManager
Para descargar los binarios que necesite de XCenter de clic [aqui](http://inmdecvd02.suranet.com:4747/svn/segurosComun/CoreGuidewire)

## Configurar Variables de entorno ##

### Variables ###

		ANT_HOME=C:\apps\ant-1.8.2
		JAVA_HOME=C:\apps\java\jdk-1.7.0_80
		MAVEN_HOME=C:\apps\apache-maven-3.3.9

		Path=%JAVA_HOME%\bin;%ANT_HOME%\bin;%MAVEN_HOME%\bin;…


## Hacer Pull del repositorio de Git del modulo requerido ##

En la [ruta](https://www.somossura.com/sites/negocio/seguros/core-seguros/_layouts/15/WopiFrame.aspx?sourcedoc=/sites/negocio/seguros/core-seguros/ArquitecturaeInfraestructura/SUGW%20ARQ%20Descarga%20inicial%20Git.docx&action=default), se encuentra un instructivo en caso que necesite hacer un paso a paso de la operación inicial sobre el repositorio. 
Después de descargar la información del repositorio recuerde Hacer clic sobre cada una de las carpetas de los submodulos



## Hacer checkOut de las librerías compartidas y de la ruta escritura ##

Para hacer Checkout de librerías compartidas con el tortoise desde el SVN se asocian las siguientes rutas:

**C:\apps\server\wls-12c.1.3\librerias** desde: [http://inmdecvd02.suranet.com:4747/svn/libs/dllo/wls12.1.3](http://inmdecvd02.suranet.com:4747/svn/libs/dllo/wls12.1.3)

**C:\apps\server\wls-12c.1.3\extLibs** desde: [http://inmdecvd02.suranet.com:4747/svn/libs/extLibs](http://inmdecvd02.suranet.com:4747/svn/libs/extLibs)

**C:\u01\escritura_12.1.3** desde:
[http://inmdecvd02.suranet.com:4747/svn/libs/dllo/escritura_12.1.3](http://inmdecvd02.suranet.com:4747/svn/libs/dllo/escritura_12.1.3)


## Ejecutar script de configuración local ##

		El Script de configuración local se encuentra en:
		C:\apps\server\wls-12c.1.3\librerias\guidewire\1.0\configIdea.cmd