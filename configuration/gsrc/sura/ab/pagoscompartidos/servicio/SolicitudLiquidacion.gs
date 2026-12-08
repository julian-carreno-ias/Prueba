package sura.ab.pagoscompartidos.servicio

uses java.util.Date

/**
 * Solicitud de liquidacion ya validada (ver api.ValidadorSolicitud).
 * El diagnostico se valida pero no se persiste ni se envia a otros sistemas: el calculo no lo
 * necesita (minimizacion de datos, Ley 1581). Solo entra al hash de idempotencia.
 */
class SolicitudLiquidacion {
  var _afiliadoId : String as AfiliadoId
  var _codigoServicio : String as CodigoServicio
  var _cantidad : int as Cantidad
  var _eventoId : String as EventoId
  var _fechaServicio : Date as FechaServicio
  var _codigoIps : String as CodigoIps
  var _diagnosticoCie10 : String as DiagnosticoCie10
  var _llaveIdempotencia : String as LlaveIdempotencia
  var _hashSolicitud : String as HashSolicitud
}
