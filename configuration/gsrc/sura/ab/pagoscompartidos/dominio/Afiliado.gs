package sura.ab.pagoscompartidos.dominio

/**
 * Afiliado del plan, independiente de la persistencia.
 * Las reglas de cobertura y de rango viven aqui porque dependen del grupo familiar.
 */
class Afiliado {
  var _id : String as readonly Id
  var _tipoDocumento : String as readonly TipoDocumento
  var _numeroDocumento : String as readonly NumeroDocumento
  var _nombre : String as readonly Nombre
  var _tipo : TipoAfiliado as readonly Tipo
  var _rango : RangoSalarial as readonly Rango
  var _estado : EstadoAfiliado as readonly Estado
  var _cotizante : Afiliado as readonly Cotizante

  construct(id : String, tipoDocumento : String, numeroDocumento : String, nombre : String,
            tipo : TipoAfiliado, rango : RangoSalarial, estado : EstadoAfiliado, cotizante : Afiliado) {
    _id = id
    _tipoDocumento = tipoDocumento
    _numeroDocumento = numeroDocumento
    _nombre = nombre
    _tipo = tipo
    _rango = rango
    _estado = estado
    _cotizante = cotizante
  }

  property get EsBeneficiario() : boolean {
    return _tipo == TipoAfiliado.BENEFICIARIO
  }

  /**
   * Un beneficiario pierde cobertura si su cotizante esta SUSPENDIDO o RETIRADO,
   * aunque su propio estado sea ACTIVO. Un beneficiario sin cotizante es un dato
   * inconsistente: se trata como sin cobertura (falla cerrada).
   */
  property get TieneCobertura() : boolean {
    if (_estado != EstadoAfiliado.ACTIVO) {
      return false
    }
    if (EsBeneficiario) {
      return _cotizante != null and _cotizante.Estado == EstadoAfiliado.ACTIVO
    }
    return true
  }

  /**
   * El rango del cotizante aplica a todo su grupo familiar.
   */
  property get RangoEfectivo() : RangoSalarial {
    return (EsBeneficiario and _cotizante != null) ? _cotizante.Rango : _rango
  }
}
