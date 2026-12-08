# Envia una notificacion firmada del SRE al servicio local (prueba manual de POST /recaudo/notificaciones).
# Uso: .\notificacion-sre.ps1 -Referencia 410020176630 -Estado VENCIDO
#      .\notificacion-sre.ps1 -Referencia 410020176630 -Estado PAGADO -FirmaInvalida
param(
    [Parameter(Mandatory = $true)][string]$Referencia,
    [ValidateSet("PAGADO", "VENCIDO")][string]$Estado = "PAGADO",
    [string]$Url = "http://localhost:8280/ab/service/recaudo/notificaciones",
    [switch]$FirmaInvalida,
    # No envia nada: imprime un curl firmado para pegar en Postman (vale 5 minutos).
    [switch]$ImprimirCurl
)
$ErrorActionPreference = "Stop"
$secreto = if ($env:PC_SRE_SECRETO_NOTIFICACIONES) { $env:PC_SRE_SECRETO_NOTIFICACIONES } else { "secreto-sre-local" }

$fecha = (Get-Date).ToString("yyyy-MM-ddTHH:mm:sszzz")
# Referencia como numero (sin comillas), igual que en el log del incidente.
$cuerpo = '{"notificacionId":"N-' + [guid]::NewGuid().ToString().Substring(0, 8) + '","cuponId":"C-1","referencia":' + $Referencia + ',"estado":"' + $Estado + '","fechaEvento":"' + $fecha + '","valorPagado":0,"numeroDocumento":"0","nombrePagador":"Prueba","concepto":"Pago compartido"}'
$bytes = [Text.Encoding]::UTF8.GetBytes($cuerpo)

$hmac = New-Object System.Security.Cryptography.HMACSHA256 (, [Text.Encoding]::UTF8.GetBytes($secreto))
$firmado = [Text.Encoding]::UTF8.GetBytes($fecha) + $bytes
$firma = -join ($hmac.ComputeHash($firmado) | ForEach-Object { $_.ToString("x2") })
if ($FirmaInvalida) { $firma = "0" * 64 }

if ($ImprimirCurl) {
    Write-Host "Pega este comando en la barra de URL de Postman (valido 5 minutos):" -ForegroundColor Cyan
    Write-Host ""
    Write-Host ("curl -X POST '" + $Url + "' -H 'Content-Type: application/json' -H 'X-Sre-Fecha: " + $fecha + "' -H 'X-Sre-Firma: " + $firma + "' --data-raw '" + $cuerpo + "'")
    exit 0
}

try {
    $r = Invoke-WebRequest -Uri $Url -Method Post -Body $bytes -ContentType "application/json" `
        -Headers @{ "X-Sre-Fecha" = $fecha; "X-Sre-Firma" = $firma } -UseBasicParsing
    Write-Host "$($r.StatusCode) $($r.Content)"
} catch {
    $resp = $_.Exception.Response
    Write-Host "$([int]$resp.StatusCode) $((New-Object IO.StreamReader($resp.GetResponseStream())).ReadToEnd())"
}
