package sura.ab.pagoscompartidos.persistencia

uses gw.testharness.RunLevel
uses gw.testharness.TestBase
uses java.util.UUID
uses sura.ab.pagoscompartidos.dominio.EstadoPago
uses sura.ab.pagoscompartidos.dominio.Fechas
uses sura.ab.pagoscompartidos.semilla.CargadorDatosSemillaPlugin
uses sura.ab.pagoscompartidos.seguridad.CifradorCampos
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
    var cifrador = new CifradorCampos("llave-de-prueba-de-integracion")
    new CargadorDatosSemillaPlugin().cargarSiFalta(cifrador)
    _repo = new RepositorioGuidewire(cifrador)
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

  function testDocumentoYNombreSeGuardanCifrados() {
    var e = gw.api.database.Query.make(Afiliado_Ext).compare("PublicID", Equals, "AF-01").select().AtMostOneRow
    assertTrue(e.NumeroDocumento.startsWith("v1:"))
    assertFalse(e.NumeroDocumento.contains("52114877"))
    assertEquals("52114877", _repo.buscarAfiliado("AF-01").NumeroDocumento)
  }

  function testLiquidacionConCopagoRecibeReferenciaDe12Digitos() {
    var r = new LiquidacionService(_repo).liquidar(solicitud("AF-03", "903841", "EV-REF-" + UUID.randomUUID().toString().substring(0, 8)))
    assertTrue(r.Liquidacion.ReferenciaCupon.matches("[0-9]{12}"))
    assertEquals(r.Liquidacion.Id, _repo.buscarPorReferencia(r.Liquidacion.ReferenciaCupon).Id)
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
