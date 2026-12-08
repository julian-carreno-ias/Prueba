package sura.ab.pagoscompartidos.dominio

uses gw.testharness.RunLevel
uses gw.testharness.TestBase
uses sura.ab.pagoscompartidos.semilla.DatosSemilla

/**
 * Reglas de la seccion 4.3 con los casos de la seccion 4.1.
 * Las liquidaciones LQ-000x de la semilla se reproducen como resultado esperado.
 */
@RunLevel(NONE)
class CalculadoraPagoCompartidoTest extends TestBase {

  // ---- cuota moderadora ----

  function testCotizanteEnConsultaPagaCuotaModeradoraDeSuRango_LQ0007() {
    var r = calcular("AF-08", "890201", 1, 0, 0)
    assertEquals(TipoCobro.CUOTA_MODERADORA, r.TipoCobro)
    assertEquals(4700, r.ValorCobro)
    assertEquals(62000, r.ValorServicio)
    assertEquals(EstadoPago.PENDIENTE, r.EstadoPago)
  }

  function testBeneficiarioEnConsultaPagaCuotaDelRangoDelCotizante() {
    // AF-02 es rango A, pero su cotizante AF-01 es rango B.
    var r = calcular("AF-02", "890201", 1, 0, 0)
    assertEquals(TipoCobro.CUOTA_MODERADORA, r.TipoCobro)
    assertEquals(18700, r.ValorCobro)
  }

  function testCuotaModeradoraNoSeMultiplicaPorCantidad() {
    var r = calcular("AF-08", "890201", 3, 0, 0)
    assertEquals(4700, r.ValorCobro)
    assertEquals(186000, r.ValorServicio)
  }

  function testCuotaModeradoraNoSeLimitaPorTopes() {
    var r = calcular("AF-08", "890201", 1, 999999, 999999)
    assertEquals(4700, r.ValorCobro)
  }

  // ---- copago ----

  function testBeneficiarioUsaPorcentajeDelRangoDelCotizante_LQ0002() {
    var r = calcular("AF-02", "903841", 1, 0, 0)
    assertEquals(TipoCobro.COPAGO, r.TipoCobro)
    assertEquals(8304, r.ValorCobro) // 48.000 x 17,3 %
  }

  function testCopagoDeProcedimientoBajoElTope_LQ0003() {
    var r = calcular("AF-02", "471200", 1, 0, 8304)
    assertEquals(1107200, r.ValorCobro) // 6.400.000 x 17,3 %
  }

  function testCopagoSeLimitaAlTopePorEvento_LQ0005() {
    // AF-07: 6.400.000 x 11,5 % (rango A del cotizante AF-06) = 736.000 > tope por evento A 327.000.
    var r = calcular("AF-07", "471200", 1, 0, 0)
    assertEquals(327000, r.ValorCobro)
  }

  function testCopagoMultiplicaTarifaPorCantidad_LQ0006() {
    var r = calcular("AF-07", "S12101", 4, 0, 327000)
    assertEquals(3120000, r.ValorServicio)
    assertEquals(327000, r.ValorCobro) // 358.800 limitado al tope por evento
  }

  function testCopagoEsElSaldoDelTopePorEvento() {
    var r = calcular("AF-07", "471200", 1, 300000, 300000)
    assertEquals(27000, r.ValorCobro)
  }

  function testCopagoEsElSaldoDelTopeAnual() {
    // AF-07 lleva 654.000 en 2026 (LQ-0005 + LQ-0006); tope anual A = 655.000.
    var r = calcular("AF-07", "903841", 1, 0, 654000)
    assertEquals(1000, r.ValorCobro)
    assertEquals(EstadoPago.PENDIENTE, r.EstadoPago)
  }

  function testTopeAlcanzadoDaCopagoCeroSinCupon() {
    var r = calcular("AF-07", "903841", 1, 0, 655000)
    assertEquals(TipoCobro.COPAGO, r.TipoCobro)
    assertEquals(0, r.ValorCobro)
    assertEquals(EstadoPago.NO_APLICA, r.EstadoPago)
  }

  function testCopagoSeTruncaAlPeso() {
    var servicio = new Servicio("X1", "Examen de prueba", TipoServicio.EXAMEN, 48001)
    var r = CalculadoraPagoCompartido.calcular(afiliado("AF-02"), servicio, 1, 0, 0)
    assertEquals(8304, r.ValorCobro) // 48.001 x 17,3 % = 8.304,173
  }

  function testCopagoDeTreintaUnidadesNoDesborda() {
    // 6.400.000 x 30 x 230 desborda un int si no se calcula en long.
    var r = calcular("AF-07", "471200", 30, 0, 0)
    assertEquals(192000000, r.ValorServicio)
    assertEquals(327000, r.ValorCobro)
  }

  function testCotizanteNoPagaCopago() {
    var r = calcular("AF-01", "903841", 1, 0, 0)
    assertEquals(TipoCobro.NINGUNO, r.TipoCobro)
    assertEquals(0, r.ValorCobro)
    assertEquals(EstadoPago.NO_APLICA, r.EstadoPago)
    assertEquals(EstadoLiquidacion.VIGENTE, r.Estado)
  }

  // ---- preventivo ----

  function testPreventivoNoPagaNada() {
    var r = calcular("AF-02", "993510", 1, 0, 0)
    assertEquals(TipoCobro.NINGUNO, r.TipoCobro)
    assertEquals(0, r.ValorCobro)
    assertEquals(EstadoPago.NO_APLICA, r.EstadoPago)
  }

  // ---- cobertura ----

  function testCotizanteSuspendidoSinCobertura() {
    var r = calcular("AF-04", "890201", 1, 0, 0)
    assertEquals(EstadoLiquidacion.RECHAZADA, r.Estado)
    assertEquals(MotivoRechazo.SIN_COBERTURA, r.MotivoRechazo)
    assertEquals(TipoCobro.NINGUNO, r.TipoCobro)
    assertEquals(0, r.ValorCobro)
    assertEquals(EstadoPago.NO_APLICA, r.EstadoPago)
  }

  function testBeneficiarioActivoDeCotizanteSuspendidoSinCobertura() {
    // AF-05 esta ACTIVA, pero su cotizante AF-04 esta SUSPENDIDO.
    var r = calcular("AF-05", "903841", 1, 0, 0)
    assertEquals(EstadoLiquidacion.RECHAZADA, r.Estado)
    assertEquals(MotivoRechazo.SIN_COBERTURA, r.MotivoRechazo)
  }

  function testAfiliadoRetiradoSinCobertura() {
    var retirado = new Afiliado("AF-99", "CC", "1", "Prueba", TipoAfiliado.COTIZANTE, RangoSalarial.A, EstadoAfiliado.RETIRADO, null)
    var r = CalculadoraPagoCompartido.calcular(retirado, servicio("890201"), 1, 0, 0)
    assertEquals(MotivoRechazo.SIN_COBERTURA, r.MotivoRechazo)
  }

  // ---- utilidades ----

  private function calcular(afiliadoId : String, codigoServicio : String, cantidad : int,
                            acumEvento : int, acumAnio : int) : ResultadoCalculo {
    return CalculadoraPagoCompartido.calcular(afiliado(afiliadoId), servicio(codigoServicio), cantidad, acumEvento, acumAnio)
  }

  private function afiliado(id : String) : Afiliado {
    return DatosSemilla.afiliados().firstWhere(\ a -> a.Id == id)
  }

  private function servicio(codigo : String) : Servicio {
    return DatosSemilla.servicios().firstWhere(\ s -> s.Codigo == codigo)
  }
}
