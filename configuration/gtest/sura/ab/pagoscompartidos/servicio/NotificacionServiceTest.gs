package sura.ab.pagoscompartidos.servicio

uses gw.testharness.RunLevel
uses gw.testharness.TestBase
uses sura.ab.pagoscompartidos.dominio.EstadoLiquidacion
uses sura.ab.pagoscompartidos.dominio.EstadoPago
uses sura.ab.pagoscompartidos.dominio.Fechas
uses sura.ab.pagoscompartidos.dominio.Liquidacion
uses sura.ab.pagoscompartidos.dominio.TipoCobro

@RunLevel(NONE)
class NotificacionServiceTest extends TestBase {
  static final var REFERENCIA = "410020113845"
  var _repo : RepositorioEnMemoria
  var _servicio : NotificacionService

  override function beforeMethod() {
    super.beforeMethod()
    _repo = new RepositorioEnMemoria()
    _servicio = new NotificacionService(_repo)
    var l = new Liquidacion()
    l.Id = "LQ-5000"
    l.AfiliadoId = "AF-02"
    l.EventoId = "EV-1"
    l.CodigoServicio = "903841"
    l.Cantidad = 1
    l.FechaServicio = Fechas.parsear("2026-11-18")
    l.ValorServicio = 48000
    l.TipoCobro = TipoCobro.COPAGO
    l.ValorCobro = 8304
    l.Estado = EstadoLiquidacion.VIGENTE
    l.EstadoPago = EstadoPago.EMITIDO
    l.ReferenciaCupon = REFERENCIA
    _repo.agregar(l)
  }

  function testPagadoSeAplica() {
    assertEquals(NotificacionService.Resultado.APLICADA, _servicio.registrar(REFERENCIA, EstadoPago.PAGADO))
    assertEquals(EstadoPago.PAGADO, _repo.buscarLiquidacion("LQ-5000").EstadoPago)
  }

  function testVencidoDespuesDePagadoNoLoCambia() {
    _servicio.registrar(REFERENCIA, EstadoPago.PAGADO)
    assertEquals(NotificacionService.Resultado.IGNORADA, _servicio.registrar(REFERENCIA, EstadoPago.VENCIDO))
    assertEquals(EstadoPago.PAGADO, _repo.buscarLiquidacion("LQ-5000").EstadoPago)
  }

  function testNotificacionesDesordenadasTerminanEnPagado() {
    _servicio.registrar(REFERENCIA, EstadoPago.VENCIDO)
    _servicio.registrar(REFERENCIA, EstadoPago.PAGADO)
    assertEquals(EstadoPago.PAGADO, _repo.buscarLiquidacion("LQ-5000").EstadoPago)
  }

  function testReintentoDelSreEsIdempotente() {
    _servicio.registrar(REFERENCIA, EstadoPago.PAGADO)
    assertEquals(NotificacionService.Resultado.IGNORADA, _servicio.registrar(REFERENCIA, EstadoPago.PAGADO))
  }

  function testReferenciaDesconocida() {
    assertEquals(NotificacionService.Resultado.REFERENCIA_DESCONOCIDA, _servicio.registrar("999999999999", EstadoPago.PAGADO))
  }

  function testLiquidacionSemillaPagadaNoPasaAVencida() {
    // LQ-0002 esta PAGADO en la semilla.
    _servicio.registrar("410020015507", EstadoPago.VENCIDO)
    assertEquals(EstadoPago.PAGADO, _repo.buscarLiquidacion("LQ-0002").EstadoPago)
  }
}
