# Levanta ContactManager en modo desarrollo con el servicio de pagos compartidos.
# Uso: .\iniciar-servicio.ps1
# Los secretos se leen de variables de entorno. Si no existen, este script define valores
# SOLO PARA DESARROLLO LOCAL; en cualquier otro ambiente deben venir del gestor de secretos.
$ErrorActionPreference = "Stop"
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
$env:Path = "$env:JAVA_HOME\bin;$env:ANT_HOME\bin;$env:Path"

if (-not $env:PC_TOKEN_PORTAL) {
    $env:PC_TOKEN_PORTAL = "token-portal-local"
    Write-Host "PC_TOKEN_PORTAL no definido: se usa el valor local de desarrollo"
}
if (-not $env:PC_SRE_SECRETO_NOTIFICACIONES) {
    $env:PC_SRE_SECRETO_NOTIFICACIONES = "secreto-sre-local"
    Write-Host "PC_SRE_SECRETO_NOTIFICACIONES no definido: se usa el valor local de desarrollo"
}
if (-not $env:PC_LLAVE_CIFRADO) {
    $env:PC_LLAVE_CIFRADO = "llave-cifrado-solo-desarrollo-local"
    Write-Host "PC_LLAVE_CIFRADO no definido: se usa el valor local de desarrollo"
}
if (-not $env:PC_SRE_API_KEY) {
    $env:PC_SRE_API_KEY = "api-key-sre-local"
    Write-Host "PC_SRE_API_KEY no definido: se usa el valor local de desarrollo"
}
if (-not $env:PC_SRE_URL) {
    $env:PC_SRE_URL = "http://localhost:8090/sre/v2"
}

Push-Location (Join-Path $raiz "ant")
try {
    & ant dev-start
} finally {
    Pop-Location
}
