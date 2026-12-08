package sura.ab.pagoscompartidos.servicio

uses gw.testharness.RunLevel
uses gw.testharness.TestBase
uses sura.ab.pagoscompartidos.dominio.EstadoLiquidacion
uses sura.ab.pagoscompartidos.dominio.EstadoPago
uses sura.ab.pagoscompartidos.dominio.Fechas
uses sura.ab.pagoscompartidos.dominio.MotivoRechazo
uses sura.ab.pagoscompartidos.dominio.TipoCobro

/**
 * Caso de uso completo contra el repositorio en memoria con la semilla de la seccion 4.1:
 * los topes salen de las liquidaciones existentes.
 */
@RunLevel(NONE)
class LiquidacionServiceTest extends TestBase {
  var _repo : RepositorioEnMemoria
  var _servicio : LiquidacionService

  override function beforeMethod() {
    super.beforeMethod()
    _repo = new RepositorioEnMemoria()
    _servicio = new LiquidacionService(_repo)
  }

  function testTopeAnualSeCalculaConLasLiquidacionesDelAnioDeLaFecha() {
    // AF-07 en 2026: LQ-0005 (327.000) + LQ-0006 (327.000) = 654.000; LQ-0001 es de 2025 y no cuenta.
    var r = _servicio.liquidar(solicitud("AF-07", "903841", 1, "EV-NUEVO", "2026-12-01", "k1"))
    assertEquals(ResultadoLiquidar.Tipo.CREADA, r.TipoResultado)
    assertEquals(1000, r.Liquidacion.ValorCobro)
    assertEquals(EstadoPago.PENDIENTE, r.Liquidacion.EstadoPago)
  }

  function testEnUnAnioNuevoElTopeAnualSeReinicia() {
    var r = _servicio.liquidar(solicitud("AF-07", "903841", 1, "EV-2027", "2027-01-10", "k1"))
    assertEquals(5520, r.Liquidacion.ValorCobro) // 48.000 x 11,5 %
  }

  function testTopePorEventoUsaLasLiquidacionesDelMismoEvento() {
    // AF-07 ya pago 327.000 en EV-5120: el evento esta en su tope.
    var r = _servicio.liquidar(solicitud("AF-07", "903841", 1, "EV-5120", "2026-02-12", "k1"))
    assertEquals(0, r.Liquidacion.ValorCobro)
    assertEquals(EstadoPago.NO_APLICA, r.Liquidacion.EstadoPago)
  }

  function testLiquidacionAnuladaNoCuentaParaTopes() {
    // LQ-0004 (EV-7702, 1.107.200) esta ANULADA: si contara, el saldo del evento seria 203.800.
    var r = _servicio.liquidar(solicitud("AF-02", "471200", 1, "EV-7702", "2026-11-20", "k1"))
    assertEquals(1107200, r.Liquidacion.ValorCobro)
  }

  function testRechazoSinCoberturaSeGuardaYRespondeComoCreada() {
    var r = _servicio.liquidar(solicitud("AF-05", "903841", 1, "EV-1", "2026-12-01", "k1"))
    assertEquals(ResultadoLiquidar.Tipo.CREADA, r.TipoResultado)
    assertEquals(EstadoLiquidacion.RECHAZADA, r.Liquidacion.Estado)
    assertEquals(MotivoRechazo.SIN_COBERTURA, r.Liquidacion.MotivoRechazo)
    assertEquals(TipoCobro.NINGUNO, r.Liquidacion.TipoCobro)
    assertNotNull(_servicio.consultar(r.Liquidacion.Id))
  }

  function testMismaLlaveYMismoCuerpoDevuelveLaMismaLiquidacion() {
    // El portal corta a los 2 s y reenvia con la misma Idempotency-Key (INC-9127: dos cupones).
    var antes = _repo.cantidad()
    var primera = _servicio.liquidar(solicitud("AF-02", "471200", 1, "EV-9", "2026-12-01", "k1"))
    var segunda = _servicio.liquidar(solicitud("AF-02", "471200", 1, "EV-9", "2026-12-01", "k1"))
    assertEquals(ResultadoLiquidar.Tipo.CREADA, primera.TipoResultado)
    assertEquals(ResultadoLiquidar.Tipo.REPETIDA, segunda.TipoResultado)
    assertEquals(primera.Liquidacion.Id, segunda.Liquidacion.Id)
    assertEquals(antes + 1, _repo.cantidad())
  }

  function testMismaLlaveEnOtraIpsEsOtraSolicitud() {
    var a = _servicio.liquidar(solicitud("AF-02", "903841", 1, "EV-9", "2026-12-01", "k1"))
    var otra = solicitud("AF-02", "903841", 1, "EV-9", "2026-12-01", "k1")
    otra.CodigoIps = "IPS-0999"
    var b = _servicio.liquidar(otra)
    assertEquals(ResultadoLiquidar.Tipo.CREADA, b.TipoResultado)
    assertFalse(a.Liquidacion.Id == b.Liquidacion.Id)
  }

  function testMismaLlaveConOtroCuerpoEsConflicto() {
    _servicio.liquidar(solicitud("AF-02", "903841", 1, "EV-9", "2026-12-01", "k1"))
    var r = _servicio.liquidar(solicitud("AF-02", "903841", 2, "EV-9", "2026-12-01", "k1"))
    assertEquals(ResultadoLiquidar.Tipo.CONFLICTO_IDEMPOTENCIA, r.TipoResultado)
    assertNull(r.Liquidacion)
  }

  function testAfiliadoInexistente() {
    var r = _servicio.liquidar(solicitud("AF-99", "903841", 1, "EV-1", "2026-12-01", "k1"))
    assertEquals(ResultadoLiquidar.Tipo.AFILIADO_NO_ENCONTRADO, r.TipoResultado)
  }

  function testServicioInexistente() {
    var r = _servicio.liquidar(solicitud("AF-02", "000000", 1, "EV-1", "2026-12-01", "k1"))
    assertEquals(ResultadoLiquidar.Tipo.SERVICIO_NO_ENCONTRADO, r.TipoResultado)
  }

  function testConsultarLiquidacionSemilla() {
    var l = _servicio.consultar("LQ-0003")
    assertEquals(1107200, l.ValorCobro)
    assertEquals("410020176630", l.ReferenciaCupon)
    assertNull(_servicio.consultar("LQ-9999"))
  }

  private function solicitud(afiliado : String, servicio : String, cantidad : int, evento : String,
                             fecha : String, llave : String) : SolicitudLiquidacion {
    var s = new SolicitudLiquidacion()
    s.AfiliadoId = afiliado
    s.CodigoServicio = servicio
    s.Cantidad = cantidad
    s.EventoId = evento
    s.FechaServicio = Fechas.parsear(fecha)
    s.CodigoIps = "IPS-0231"
    s.DiagnosticoCie10 = "K80.2"
    s.LlaveIdempotencia = llave
    // En produccion lo calcula ValidadorSolicitud; aqui basta con que dependa del cuerpo.
    s.HashSolicitud = afiliado + "|" + servicio + "|" + cantidad + "|" + evento + "|" + fecha
    return s
  }
}
