package sura.ab.pagoscompartidos.api

uses gw.testharness.RunLevel
uses gw.testharness.TestBase
uses sura.ab.pagoscompartidos.dominio.EstadoPago

@RunLevel(NONE)
class LectorNotificacionSreTest extends TestBase {

  function testReferenciaComoNumeroSeLeeComoTextoExacto() {
    // Asi llego en el log del incidente: "referencia":410020113845 (sin comillas).
    var n = LectorNotificacionSre.leer("{\"notificacionId\":\"N-1\",\"referencia\":410020113845,\"estado\":\"PAGADO\"}")
    assertNull(n.Error)
    assertEquals("410020113845", n.Referencia)
    assertEquals(EstadoPago.PAGADO, n.Estado)
  }

  function testReferenciaComoTexto() {
    var n = LectorNotificacionSre.leer("{\"referencia\":\"410020113845\",\"estado\":\"VENCIDO\"}")
    assertEquals("410020113845", n.Referencia)
    assertEquals(EstadoPago.VENCIDO, n.Estado)
  }

  function testReferenciaQueNoTiene12Digitos() {
    assertNotNull(LectorNotificacionSre.leer("{\"referencia\":\"4100201138\",\"estado\":\"PAGADO\"}").Error)
    assertNotNull(LectorNotificacionSre.leer("{\"referencia\":4.10020113845E11,\"estado\":\"PAGADO\"}").Error)
  }

  function testEstadoDesconocido() {
    assertNotNull(LectorNotificacionSre.leer("{\"referencia\":\"410020113845\",\"estado\":\"EMITIDO\"}").Error)
  }

  function testCuerpoInvalido() {
    assertNotNull(LectorNotificacionSre.leer("no json").Error)
  }
}
