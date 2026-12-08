package sura.ab.pagoscompartidos.servicio

uses gw.testharness.RunLevel
uses gw.testharness.TestBase
uses java.util.Date
uses sura.ab.pagoscompartidos.dominio.EstadoPago
uses sura.ab.pagoscompartidos.dominio.Fechas
uses sura.ab.pagoscompartidos.integracion.ClienteSreFalso
uses sura.ab.pagoscompartidos.integracion.LimitadorTasa
uses sura.ab.pagoscompartidos.integracion.ResultadoEmision

/**
 * Integracion resiliente: fallas, reintentos y no duplicacion, con un SRE falso.
 */
@RunLevel(NONE)
class EmisorCuponesTest extends TestBase {
  var _repo : RepositorioEnMemoria

  override function beforeMethod() {
    super.beforeMethod()
    _repo = new RepositorioEnMemoria()
  }

  function testCopagoEmiteCuponEnLaPeticion() {
    var sre = new ClienteSreFalso({ResultadoEmision.EMITIDO})
    var r = servicio(sre, 10).liquidar(solicitud("k1"))
    assertEquals(EstadoPago.EMITIDO, r.Liquidacion.EstadoPago)
    assertNotNull(r.Liquidacion.ReferenciaCupon)
    assertEquals(1, sre.Recibidas.size())
    assertEquals(r.Liquidacion.ReferenciaCupon, sre.Recibidas.first().Referencia)
  }

  function testSreCaidoDejaPendienteConReintentoProgramado() {
    var sre = new ClienteSreFalso({ResultadoEmision.NO_DISPONIBLE})
    var r = servicio(sre, 10).liquidar(solicitud("k1"))
    assertEquals(EstadoPago.PENDIENTE, r.Liquidacion.EstadoPago)
    var guardada = _repo.buscarLiquidacion(r.Liquidacion.Id)
    assertEquals(1, guardada.IntentosEmision)
    assertNotNull(guardada.ProximoIntentoEmision)
  }

  function testReintentoUsaLaMismaReferenciaYUn409EsExito() {
    // 503 despues de emitir: el reintento recibe 409 (ya existia) y no se crea otro cupon.
    var sre = new ClienteSreFalso({ResultadoEmision.NO_DISPONIBLE, ResultadoEmision.YA_EXISTIA})
    var emisor = new EmisorCupones(_repo, sre, new LimitadorTasa(10))
    var r = new LiquidacionService(_repo, emisor).liquidar(solicitud("k1"))
    var pendiente = _repo.buscarLiquidacion(r.Liquidacion.Id)

    emisor.intentarEmitir(pendiente, _repo.buscarAfiliado("AF-07"))

    assertEquals(EstadoPago.EMITIDO, _repo.buscarLiquidacion(r.Liquidacion.Id).EstadoPago)
    assertEquals(2, sre.Recibidas.size())
    assertEquals(sre.Recibidas.get(0).Referencia, sre.Recibidas.get(1).Referencia)
  }

  function testReenvioDelPortalReintentaLaEmisionSinCrearOtraLiquidacion() {
    var sre = new ClienteSreFalso({ResultadoEmision.NO_DISPONIBLE, ResultadoEmision.EMITIDO})
    var servicio = servicio(sre, 10)
    var primera = servicio.liquidar(solicitud("k1"))
    var antes = _repo.cantidad()
    var reenvio = servicio.liquidar(solicitud("k1"))
    assertEquals(ResultadoLiquidar.Tipo.REPETIDA, reenvio.TipoResultado)
    assertEquals(primera.Liquidacion.Id, reenvio.Liquidacion.Id)
    assertEquals(EstadoPago.EMITIDO, reenvio.Liquidacion.EstadoPago)
    assertEquals(antes, _repo.cantidad())
  }

  function testRechazoDelSreNoSeReintentaAutomaticamente() {
    var r = servicio(new ClienteSreFalso({ResultadoEmision.RECHAZADO}), 10).liquidar(solicitud("k1"))
    var guardada = _repo.buscarLiquidacion(r.Liquidacion.Id)
    assertEquals(EstadoPago.PENDIENTE, guardada.EstadoPago)
    assertNull(guardada.ProximoIntentoEmision)
  }

  function testSinCupoDelLimitadorNoLlamaAlSre() {
    var sre = new ClienteSreFalso({})
    var limitador = new LimitadorTasa(1)
    limitador.intentarAdquirir()
    var r = new LiquidacionService(_repo, new EmisorCupones(_repo, sre, limitador)).liquidar(solicitud("k1"))
    assertEquals(EstadoPago.PENDIENTE, r.Liquidacion.EstadoPago)
    assertEquals(0, sre.Recibidas.size())
  }

  function testPagoNotificadoAntesDeLaRespuestaDelSreNoSeSobrescribe() {
    var sre = new ClienteSreFalso({ResultadoEmision.NO_DISPONIBLE, ResultadoEmision.EMITIDO})
    var emisor = new EmisorCupones(_repo, sre, new LimitadorTasa(10))
    var r = new LiquidacionService(_repo, emisor).liquidar(solicitud("k1"))
    new NotificacionService(_repo).registrar(r.Liquidacion.ReferenciaCupon, EstadoPago.PAGADO)

    emisor.intentarEmitir(_repo.buscarLiquidacion(r.Liquidacion.Id), _repo.buscarAfiliado("AF-07"))
    assertEquals(EstadoPago.PAGADO, _repo.buscarLiquidacion(r.Liquidacion.Id).EstadoPago)
  }

  function testSinCobroNoSeEmiteCupon() {
    var sre = new ClienteSreFalso({})
    var s = solicitud("k1")
    s.CodigoServicio = "993510" // preventivo
    var r = servicio(sre, 10).liquidar(s)
    assertNull(r.Liquidacion.ReferenciaCupon)
    assertEquals(0, sre.Recibidas.size())
  }

  function testReservaSoloPendientesVencidas() {
    var r = servicio(new ClienteSreFalso({ResultadoEmision.NO_DISPONIBLE}), 10).liquidar(solicitud("k1"))
    assertTrue(_repo.reservarEmisionesPendientes(new Date(), 10).Empty)
    var dentroDeUnaHora = new Date(java.lang.System.currentTimeMillis() + 3600000)
    assertEquals(r.Liquidacion.Id, _repo.reservarEmisionesPendientes(dentroDeUnaHora, 10).first().Id)
  }

  private function servicio(sre : ClienteSreFalso, tasa : int) : LiquidacionService {
    return new LiquidacionService(_repo, new EmisorCupones(_repo, sre, new LimitadorTasa(tasa)))
  }

  private function solicitud(llave : String) : SolicitudLiquidacion {
    var s = new SolicitudLiquidacion()
    s.AfiliadoId = "AF-07"
    s.CodigoServicio = "903841"
    s.Cantidad = 1
    s.EventoId = "EV-SRE"
    s.FechaServicio = Fechas.parsear("2027-01-10")
    s.CodigoIps = "IPS-0231"
    s.DiagnosticoCie10 = "E78.5"
    s.LlaveIdempotencia = llave
    s.HashSolicitud = "hash-" + llave
    return s
  }
}
