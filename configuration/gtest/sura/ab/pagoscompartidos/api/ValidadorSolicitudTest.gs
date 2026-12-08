package sura.ab.pagoscompartidos.api

uses gw.testharness.RunLevel
uses gw.testharness.TestBase

@RunLevel(NONE)
class ValidadorSolicitudTest extends TestBase {
  static final var LLAVE = "7c1e90aa-1b2c-4d3e-8f90-a1b2c3d4e5f6"

  function testCuerpoValido() {
    var r = ValidadorSolicitud.validar(cuerpo("2", "\"2026-12-01\"", "\"K80.2\""), LLAVE)
    assertTrue(r.EsValido)
    assertEquals(2, r.Solicitud.Cantidad)
    assertEquals("AF-02", r.Solicitud.AfiliadoId)
    assertEquals(64, r.Solicitud.HashSolicitud.length())
  }

  function testCantidadFueraDeRango() {
    assertFalse(ValidadorSolicitud.validar(cuerpo("0", "\"2026-12-01\"", "\"K80.2\""), LLAVE).EsValido)
    assertFalse(ValidadorSolicitud.validar(cuerpo("31", "\"2026-12-01\"", "\"K80.2\""), LLAVE).EsValido)
  }

  function testCantidadNoEntera() {
    assertFalse(ValidadorSolicitud.validar(cuerpo("1.5", "\"2026-12-01\"", "\"K80.2\""), LLAVE).EsValido)
    assertFalse(ValidadorSolicitud.validar(cuerpo("\"2\"", "\"2026-12-01\"", "\"K80.2\""), LLAVE).EsValido)
  }

  function testCantidadConDecimalCeroEsEntera() {
    assertTrue(ValidadorSolicitud.validar(cuerpo("2.0", "\"2026-12-01\"", "\"K80.2\""), LLAVE).EsValido)
  }

  function testFechaInexistente() {
    assertFalse(ValidadorSolicitud.validar(cuerpo("1", "\"2026-02-30\"", "\"K80.2\""), LLAVE).EsValido)
  }

  function testDiagnosticoConFormatoInvalido() {
    assertFalse(ValidadorSolicitud.validar(cuerpo("1", "\"2026-12-01\"", "\"colelitiasis\""), LLAVE).EsValido)
  }

  function testIdempotencyKeyObligatoriaYUuid() {
    assertFalse(ValidadorSolicitud.validar(cuerpo("1", "\"2026-12-01\"", "\"K80.2\""), null).EsValido)
    assertFalse(ValidadorSolicitud.validar(cuerpo("1", "\"2026-12-01\"", "\"K80.2\""), "7c1e-90aa").EsValido)
  }

  function testCuerpoNoJson() {
    assertFalse(ValidadorSolicitud.validar("esto no es json", LLAVE).EsValido)
    assertFalse(ValidadorSolicitud.validar("[]", LLAVE).EsValido)
  }

  function testErroresNoRepitenElValorRecibido() {
    var r = ValidadorSolicitud.validar(cuerpo("1", "\"2026-12-01\"", "\"DIAGNOSTICO SECRETO\""), LLAVE)
    for (e in r.Errores) {
      assertFalse(e.contains("SECRETO"))
    }
  }

  function testMismoCuerpoMismoHash() {
    var a = ValidadorSolicitud.validar(cuerpo("1", "\"2026-12-01\"", "\"K80.2\""), LLAVE)
    var b = ValidadorSolicitud.validar(cuerpo("1", "\"2026-12-01\"", "\"K80.2\""), LLAVE)
    var c = ValidadorSolicitud.validar(cuerpo("2", "\"2026-12-01\"", "\"K80.2\""), LLAVE)
    assertEquals(a.Solicitud.HashSolicitud, b.Solicitud.HashSolicitud)
    assertFalse(a.Solicitud.HashSolicitud == c.Solicitud.HashSolicitud)
  }

  private function cuerpo(cantidad : String, fecha : String, diagnostico : String) : String {
    return "{\"afiliadoId\":\"AF-02\",\"codigoServicio\":\"471200\",\"cantidad\":" + cantidad
        + ",\"eventoId\":\"EV-7781\",\"fechaServicio\":" + fecha
        + ",\"codigoIps\":\"IPS-0231\",\"diagnosticoCie10\":" + diagnostico + "}"
  }
}
