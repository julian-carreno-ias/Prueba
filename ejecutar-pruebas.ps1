# Ejecuta las pruebas unitarias del servicio de pagos compartidos (paquete sura.ab.pagoscompartidos).
# Uso: .\ejecutar-pruebas.ps1
# Requisitos: ANT_HOME y JAVA_HOME (JDK 1.7) configurados, como indica el README del proyecto.
$ErrorActionPreference = "Stop"
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
$env:Path = "$env:JAVA_HOME\bin;$env:ANT_HOME\bin;$env:Path"

Push-Location (Join-Path $raiz "ant")
try {
    & ant sura.run-unit-tests "-Dgunit.test.packages=sura.ab.pagoscompartidos"
    $codigo = $LASTEXITCODE
} finally {
    Pop-Location
}

$reporte = Join-Path (Split-Path -Parent $raiz) "build\reports\unitarias\raw"
Write-Host ""
Write-Host "Reportes JUnit (XML): $reporte"
Write-Host "Log: C:\tmp\gwlogs\ContactManagerTrainingApp\run-unit-tests.log"

# Resumen por clase de prueba, leído de los XML de JUnit
Write-Host ""
Write-Host "Resumen por clase:" -ForegroundColor Cyan
$suites = Get-ChildItem (Join-Path $reporte "*.xml") |
    ForEach-Object { ([xml](Get-Content $_.FullName)).testsuite }
$suites | Select-Object name, tests, failures, errors | Format-Table -AutoSize

$fallos = ($suites | Measure-Object -Property failures -Sum).Sum + ($suites | Measure-Object -Property errors -Sum).Sum
if ($fallos -gt 0) {
    Write-Host "Hay $fallos pruebas con fallos o errores." -ForegroundColor Red
    if ($codigo -eq 0) { $codigo = 1 }
} else {
    Write-Host "Todas las pruebas pasaron." -ForegroundColor Green
}

exit $codigo