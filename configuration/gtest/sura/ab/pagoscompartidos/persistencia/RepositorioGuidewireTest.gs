package sura.ab.pagoscompartidos.persistencia

uses gw.testharness.RunLevel
uses gw.testharness.TestBase
uses java.util.UUID
uses sura.ab.pagoscompartidos.dominio.EstadoPago
uses sura.ab.pagoscompartidos.dominio.Fechas
uses sura.ab.pagoscompartidos.semilla.CargadorDatosSemillaPlugin
uses sura.ab.pagoscompartidos.servicio.LiquidacionService
uses sura.ab.pagoscompartidos.servicio.NotificacionService
uses sura.ab.pagoscompartidos.servicio.ResultadoLiquidar
uses sura.ab.pagoscompartidos.servicio.SolicitudLiquidacion

/**
 * Integracion con la base de datos (H2 en memoria): entidades, consultas, secuencia y transacciones reales.
 */
@RunLevel(MULTIUSER)
class RepositorioGuidewireTest extends TestBase {
  var _repo : RepositorioGuidewire

  override function beforeMethod() {
    super.beforeMethod()
    new CargadorDatosSemillaPlugin().cargarSiFalta()
    _repo = new RepositorioGuidewire()
  }

  function testLeeLaSemilla() {
    assertEquals("AF-06", _repo.buscarAfiliado("AF-07").Cotizante.Id)
    assertEquals(6400000, _repo.buscarServicio("471200").Valor)
    assertEquals(1107200, _repo.buscarLiquidacion("LQ-0003").ValorCobro)
    assertEquals("LQ-0003", _repo.buscarPorReferencia("410020176630").Id)
  }

  function testLiquidaYGuardaConTopesDesdeLaBase() {
    var servicio = new LiquidacionService(_repo)
    var s = solicitud("AF-02", "903841", "EV-INT-" + UUID.randomUUID().toString().substring(0, 8))
    var r = servicio.liquidar(s)
    assertEquals(ResultadoLiquidar.Tipo.CREADA, r.TipoResultado)
    assertTrue(r.Liquidacion.Id.startsWith("LQ-"))
    assertEquals(8304, r.Liquidacion.ValorCobro)

    var repetida = servicio.liquidar(s)
    assertEquals(ResultadoLiquidar.Tipo.REPETIDA, repetida.TipoResultado)
    assertEquals(r.Liquidacion.Id, repetida.Liquidacion.Id)
  }

  function testNotificacionVencidoNoCambiaUnPagado() {
    var resultado = new NotificacionService(_repo).registrar("410020015507", EstadoPago.VENCIDO)
    assertEquals(NotificacionService.Resultado.IGNORADA, resultado)
    assertEquals(EstadoPago.PAGADO, _repo.buscarLiquidacion("LQ-0002").EstadoPago)
  }

  private function solicitud(afiliado : String, servicio : String, evento : String) : SolicitudLiquidacion {
    var s = new SolicitudLiquidacion()
    s.AfiliadoId = afiliado
    s.CodigoServicio = servicio
    s.Cantidad = 1
    s.EventoId = evento
    s.FechaServicio = Fechas.parsear("2026-12-10")
    s.CodigoIps = "IPS-0231"
    s.DiagnosticoCie10 = "E78.5"
    s.LlaveIdempotencia = UUID.randomUUID().toString()
    s.HashSolicitud = "hash-" + evento
    return s
  }
}
