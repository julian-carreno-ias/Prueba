package sura.ab.pagoscompartidos.seguridad

uses gw.testharness.RunLevel
uses gw.testharness.TestBase

@RunLevel(NONE)
class SeguridadTest extends TestBase {
  static final var SECRETO = "secreto-de-prueba"
  static final var FECHA = "2026-11-17T05:50:13-05:00"
  static final var AHORA_MS = javax.xml.bind.DatatypeConverter.parseDateTime(FECHA).TimeInMillis
  static final var TOLERANCIA_MS : long = 300000

  // ---- firma SRE ----

  function testFirmaValida() {
    var cuerpo = "{\"referencia\":\"410020113845\",\"estado\":\"PAGADO\"}".getBytes("UTF-8")
    var firma = FirmaSre.calcular(SECRETO, FECHA, cuerpo)
    assertTrue(FirmaSre.esValida(SECRETO, FECHA, cuerpo, firma, AHORA_MS, TOLERANCIA_MS))
  }

  function testFirmaDeCuerpoAlteradoEsInvalida() {
    var original = "{\"estado\":\"PAGADO\"}".getBytes("UTF-8")
    var alterado = "{\"estado\":\"VENCIDO\"}".getBytes("UTF-8")
    var firma = FirmaSre.calcular(SECRETO, FECHA, original)
    assertFalse(FirmaSre.esValida(SECRETO, FECHA, alterado, firma, AHORA_MS, TOLERANCIA_MS))
  }

  function testFirmaConOtroSecretoEsInvalida() {
    var cuerpo = "{}".getBytes("UTF-8")
    var firma = FirmaSre.calcular("otro", FECHA, cuerpo)
    assertFalse(FirmaSre.esValida(SECRETO, FECHA, cuerpo, firma, AHORA_MS, TOLERANCIA_MS))
  }

  function testFirmaFueraDeLaVentanaDeTiempoEsInvalida() {
    var cuerpo = "{}".getBytes("UTF-8")
    var firma = FirmaSre.calcular(SECRETO, FECHA, cuerpo)
    assertFalse(FirmaSre.esValida(SECRETO, FECHA, cuerpo, firma, AHORA_MS + TOLERANCIA_MS + 1, TOLERANCIA_MS))
  }

  function testSinSecretoConfiguradoFallaCerrado() {
    var cuerpo = "{}".getBytes("UTF-8")
    assertFalse(FirmaSre.esValida(null, FECHA, cuerpo, "abc", AHORA_MS, TOLERANCIA_MS))
  }

  // ---- token del portal ----

  function testTokenValido() {
    assertTrue(ValidadorTokenPortal.esValido("Bearer token-123", "token-123"))
  }

  function testTokenInvalidoOAusente() {
    assertFalse(ValidadorTokenPortal.esValido("Bearer otro", "token-123"))
    assertFalse(ValidadorTokenPortal.esValido(null, "token-123"))
    assertFalse(ValidadorTokenPortal.esValido("token-123", "token-123"))
  }

  function testSinTokenConfiguradoFallaCerrado() {
    assertFalse(ValidadorTokenPortal.esValido("Bearer ", ""))
    assertFalse(ValidadorTokenPortal.esValido("Bearer x", null))
  }
}
