package sura.ab.pagoscompartidos.dominio

uses java.util.Date

/**
 * Liquidacion de un pago compartido, independiente de la persistencia.
 * Contenedor de datos: las reglas estan en CalculadoraPagoCompartido y TransicionEstadoPago.
 */
class Liquidacion {
  var _id : String as Id
  var _afiliadoId : String as AfiliadoId
  var _eventoId : String as EventoId
  var _codigoServicio : String as CodigoServicio
  var _cantidad : int as Cantidad
  var _fechaServicio : Date as FechaServicio
  var _valorServicio : int as ValorServicio
  var _tipoCobro : TipoCobro as TipoCobro
  var _valorCobro : int as ValorCobro
  var _estado : EstadoLiquidacion as Estado
  var _motivoRechazo : MotivoRechazo as MotivoRechazo
  var _estadoPago : EstadoPago as EstadoPago
  var _referenciaCupon : String as ReferenciaCupon
  var _fechaLimiteCupon : Date as FechaLimiteCupon
  var _intentosEmision : java.lang.Integer as IntentosEmision
  var _proximoIntentoEmision : Date as ProximoIntentoEmision
  var _codigoIps : String as CodigoIps
  var _llaveIdempotencia : String as LlaveIdempotencia
  var _hashSolicitud : String as HashSolicitud

  /**
   * Cuenta para los topes: copago de una liquidacion VIGENTE (ANULADAS y RECHAZADAS no cuentan).
   */
  property get CuentaParaTopes() : boolean {
    return _estado == EstadoLiquidacion.VIGENTE and _tipoCobro == TipoCobro.COPAGO
  }
}
