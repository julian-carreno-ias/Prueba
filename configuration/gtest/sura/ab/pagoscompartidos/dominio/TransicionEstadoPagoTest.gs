package sura.ab.pagoscompartidos.dominio

uses gw.testharness.RunLevel
uses gw.testharness.TestBase

@RunLevel(NONE)
class TransicionEstadoPagoTest extends TestBase {

  function testEmitidoPasaAPagado() {
    assertEquals(EstadoPago.PAGADO, TransicionEstadoPago.siguiente(EstadoPago.EMITIDO, EstadoPago.PAGADO))
  }

  function testEmitidoPasaAVencido() {
    assertEquals(EstadoPago.VENCIDO, TransicionEstadoPago.siguiente(EstadoPago.EMITIDO, EstadoPago.VENCIDO))
  }

  function testVencidoDespuesDePagadoSeIgnora() {
    // Incidente 17-nov: 1.214 liquidaciones quedaron VENCIDO despues de PAGADO.
    assertNull(TransicionEstadoPago.siguiente(EstadoPago.PAGADO, EstadoPago.VENCIDO))
  }

  function testPagadoQueLlegaDespuesDeVencidoSeAplica() {
    // INC-9124: la afiliada pago el 16-nov y la notificacion llego desordenada.
    assertEquals(EstadoPago.PAGADO, TransicionEstadoPago.siguiente(EstadoPago.VENCIDO, EstadoPago.PAGADO))
  }

  function testNotificacionRepetidaNoCambiaNada() {
    assertNull(TransicionEstadoPago.siguiente(EstadoPago.PAGADO, EstadoPago.PAGADO))
    assertNull(TransicionEstadoPago.siguiente(EstadoPago.VENCIDO, EstadoPago.VENCIDO))
  }

  function testLiquidacionSinCobroIgnoraNotificaciones() {
    assertNull(TransicionEstadoPago.siguiente(EstadoPago.NO_APLICA, EstadoPago.PAGADO))
  }
}
