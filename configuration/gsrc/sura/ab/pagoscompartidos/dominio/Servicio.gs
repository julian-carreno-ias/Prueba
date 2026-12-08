package sura.ab.pagoscompartidos.dominio

/**
 * Servicio del catalogo con su tarifa unitaria en pesos.
 */
class Servicio {
  var _codigo : String as readonly Codigo
  var _nombre : String as readonly Nombre
  var _tipo : TipoServicio as readonly Tipo
  var _valor : int as readonly Valor

  construct(codigo : String, nombre : String, tipo : TipoServicio, valor : int) {
    _codigo = codigo
    _nombre = nombre
    _tipo = tipo
    _valor = valor
  }
}
