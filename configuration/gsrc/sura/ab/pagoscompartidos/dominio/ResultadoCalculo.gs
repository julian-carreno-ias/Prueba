package sura.ab.pagoscompartidos.dominio

/**
 * Resultado inmutable de aplicar las reglas del plan a una solicitud.
 */
class ResultadoCalculo {
  var _estado : EstadoLiquidacion as readonly Estado
  var _motivoRechazo : MotivoRechazo as readonly MotivoRechazo
  var _tipoCobro : TipoCobro as readonly TipoCobro
  var _valorServicio : int as readonly ValorServicio
  var _valorCobro : int as readonly ValorCobro
  var _estadoPago : EstadoPago as readonly EstadoPago

  construct(estado : EstadoLiquidacion, motivoRechazo : MotivoRechazo, tipoCobro : TipoCobro,
            valorServicio : int, valorCobro : int, estadoPago : EstadoPago) {
    _estado = estado
    _motivoRechazo = motivoRechazo
    _tipoCobro = tipoCobro
    _valorServicio = valorServicio
    _valorCobro = valorCobro
    _estadoPago = estadoPago
  }
}
