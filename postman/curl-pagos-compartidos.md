# Pruebas con curl para pegar en Postman

Para usar Postman sin iniciar sesión (sin *Import*): abrir una petición nueva, pegar el comando
completo en la barra de URL (Postman lo convierte en petición) y dar **Send**.
Con sesión, se puede importar en su lugar `pagos-compartidos.postman_collection.json`, que trae las
mismas peticiones con verificaciones automáticas.

Requisito: servidor arriba con `.\iniciar-servicio.ps1` (token `token-portal-local`).
Las `Idempotency-Key` son fijas: repetir un comando devuelve la liquidación ya guardada; para crear
otra, cambiar la última cifra de la llave.

## Liquidaciones

**01 · Copago AF-07** → 201, `valorCobro` 1000 (saldo del tope anual; 0 si ya se corrió antes)
```
curl -X POST 'http://localhost:8280/ab/service/liquidaciones' -H 'Authorization: Bearer token-portal-local' -H 'Content-Type: application/json' -H 'Idempotency-Key: 7c1e90aa-1b2c-4d3e-8f90-a1b2c3d4e5f6' --data-raw '{"afiliadoId":"AF-07","codigoServicio":"903841","cantidad":1,"eventoId":"EV-9001","fechaServicio":"2026-12-10","codigoIps":"IPS-0231","diagnosticoCie10":"E78.5"}'
```

**02 · Reintento con la misma llave** → volver a dar *Send* en la 01: 201, mismo `id` y encabezado
de respuesta `Idempotent-Replayed: true`.

**03 · Misma llave con otro cuerpo** → 422 `IDEMPOTENCY_KEY_REUSADA`
```
curl -X POST 'http://localhost:8280/ab/service/liquidaciones' -H 'Authorization: Bearer token-portal-local' -H 'Content-Type: application/json' -H 'Idempotency-Key: 7c1e90aa-1b2c-4d3e-8f90-a1b2c3d4e5f6' --data-raw '{"afiliadoId":"AF-07","codigoServicio":"903841","cantidad":2,"eventoId":"EV-9001","fechaServicio":"2026-12-10","codigoIps":"IPS-0231","diagnosticoCie10":"E78.5"}'
```

**04 · Cuota moderadora AF-08** → 201, `CUOTA_MODERADORA` 4700
```
curl -X POST 'http://localhost:8280/ab/service/liquidaciones' -H 'Authorization: Bearer token-portal-local' -H 'Content-Type: application/json' -H 'Idempotency-Key: 2b6f0c1e-0000-4000-8000-000000000004' --data-raw '{"afiliadoId":"AF-08","codigoServicio":"890201","cantidad":1,"eventoId":"EV-9002","fechaServicio":"2026-12-10","codigoIps":"IPS-0231","diagnosticoCie10":"Z00.0"}'
```

**05 · AF-05 sin cobertura** → 201, `RECHAZADA` / `SIN_COBERTURA`
```
curl -X POST 'http://localhost:8280/ab/service/liquidaciones' -H 'Authorization: Bearer token-portal-local' -H 'Content-Type: application/json' -H 'Idempotency-Key: 2b6f0c1e-0000-4000-8000-000000000005' --data-raw '{"afiliadoId":"AF-05","codigoServicio":"903841","cantidad":1,"eventoId":"EV-9003","fechaServicio":"2026-12-10","codigoIps":"IPS-0231","diagnosticoCie10":"E78.5"}'
```

**06 · Afiliado inexistente** → 404 `AFILIADO_NO_ENCONTRADO`
```
curl -X POST 'http://localhost:8280/ab/service/liquidaciones' -H 'Authorization: Bearer token-portal-local' -H 'Content-Type: application/json' -H 'Idempotency-Key: 2b6f0c1e-0000-4000-8000-000000000006' --data-raw '{"afiliadoId":"AF-99","codigoServicio":"903841","cantidad":1,"eventoId":"EV-9004","fechaServicio":"2026-12-10","codigoIps":"IPS-0231","diagnosticoCie10":"E78.5"}'
```

**07 · Cantidad 31** → 400 con la lista de errores
```
curl -X POST 'http://localhost:8280/ab/service/liquidaciones' -H 'Authorization: Bearer token-portal-local' -H 'Content-Type: application/json' -H 'Idempotency-Key: 2b6f0c1e-0000-4000-8000-000000000007' --data-raw '{"afiliadoId":"AF-07","codigoServicio":"903841","cantidad":31,"eventoId":"EV-9005","fechaServicio":"2026-12-10","codigoIps":"IPS-0231","diagnosticoCie10":"E78.5"}'
```

**08 · Sin token** → 401
```
curl 'http://localhost:8280/ab/service/liquidaciones/LQ-0003'
```

**09 · Consultar LQ-0003** → 200, `valorCobro` 1107200, `estadoPago` PAGADO
```
curl 'http://localhost:8280/ab/service/liquidaciones/LQ-0003' -H 'Authorization: Bearer token-portal-local'
```

## Notificación del SRE

La firma HMAC incluye la hora (`X-Sre-Fecha`) y el servicio rechaza firmas de más de 5 minutos, así
que este curl no puede ser fijo. Generarlo en PowerShell y pegarlo en Postman antes de 5 minutos:

```powershell
.\notificacion-sre.ps1 -Referencia 410020176630 -Estado VENCIDO -ImprimirCurl
```

- **10 · VENCIDO sobre un cupón PAGADO** → 200 `{"resultado":"IGNORADA"}` (un cupón pagado no cambia).
- **11 · Firma inválida** → en Postman cambiar el valor del encabezado `X-Sre-Firma` y reenviar: 401.
