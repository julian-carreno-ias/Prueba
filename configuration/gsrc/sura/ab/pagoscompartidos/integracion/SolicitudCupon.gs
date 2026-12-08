package sura.ab.pagoscompartidos.integracion

uses java.util.Date
uses sura.ab.pagoscompartidos.dominio.Afiliado
uses sura.ab.pagoscompartidos.dominio.Liquidacion
uses sura.ab.pagoscompartidos.dominio.ReglasCupon

/**
 * Datos que se envian al SRE: SOLO los que el banco necesita para cobrar (minimizacion, Ley 1581).
 * No viajan el servicio, el diagnostico ni el evento.
 */
class SolicitudCupon {
  var _referencia : String as readonly Referencia
  var _tipoDocumento : String as readonly TipoDocumento
  var _numeroDocumento : String as readonly NumeroDocumento
  var _nombrePagador : String as readonly NombrePagador
  var _valor : int as readonly Valor
  var _fechaLimite : Date as readonly FechaLimite
  var _concepto : String as readonly Concepto

  construct(referencia : String, tipoDocumento : String, numeroDocumento : String, nombrePagador : String,
            valor : int, fechaLimite : Date, concepto : String) {
    _referencia = referencia
    _tipoDocumento = tipoDocumento
    _numeroDocumento = numeroDocumento
    _nombrePagador = nombrePagador
    _valor = valor
    _fechaLimite = fechaLimite
    _concepto = concepto
  }

  /** El pagador es el afiliado (supuesto S9). */
  static function desde(l : Liquidacion, afiliado : Afiliado) : SolicitudCupon {
    return new SolicitudCupon(l.ReferenciaCupon, afiliado.TipoDocumento, afiliado.NumeroDocumento,
        ReglasCupon.nombrePagador(afiliado.Nombre), l.ValorCobro, l.FechaLimiteCupon, ReglasCupon.concepto(l.Id))
  }
}
