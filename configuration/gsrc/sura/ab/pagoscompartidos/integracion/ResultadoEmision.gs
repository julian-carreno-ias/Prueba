package sura.ab.pagoscompartidos.integracion

/**
 * Resultado de pedir un cupon al SRE.
 */
enum ResultadoEmision {
  /** 201: cupon emitido. */
  EMITIDO,
  /** 409: la referencia ya existia con los mismos datos (un intento anterior si llego). Es exito. */
  YA_EXISTIA,
  /** 400 o 422: el SRE rechaza la solicitud; reintentar no sirve. */
  RECHAZADO,
  /** 503, 5xx, 429, corte por tiempo o error de red: puede haberse emitido; reintentar con la MISMA referencia. */
  NO_DISPONIBLE
}
