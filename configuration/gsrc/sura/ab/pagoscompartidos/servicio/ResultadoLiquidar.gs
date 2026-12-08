package sura.ab.pagoscompartidos.servicio

uses sura.ab.pagoscompartidos.dominio.Liquidacion

/**
 * Resultado de LiquidacionService.liquidar. El servlet lo traduce a codigo HTTP.
 */
class ResultadoLiquidar {

  enum Tipo {
    /** 201: liquidacion nueva. */
    CREADA,
    /** 201: reintento con la misma Idempotency-Key y el mismo cuerpo; misma liquidacion. */
    REPETIDA,
    /** 422: la Idempotency-Key ya se uso con un cuerpo distinto. */
    CONFLICTO_IDEMPOTENCIA,
    /** 404 */
    AFILIADO_NO_ENCONTRADO,
    /** 404 */
    SERVICIO_NO_ENCONTRADO
  }

  var _tipo : Tipo as readonly TipoResultado
  var _liquidacion : Liquidacion as readonly Liquidacion

  construct(tipo : Tipo, liquidacion : Liquidacion) {
    _tipo = tipo
    _liquidacion = liquidacion
  }
}
