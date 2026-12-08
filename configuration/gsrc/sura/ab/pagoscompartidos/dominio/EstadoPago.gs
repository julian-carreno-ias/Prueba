package sura.ab.pagoscompartidos.dominio

/**
 * Estado del pago. PAGADO es terminal (ver TransicionEstadoPago).
 */
enum EstadoPago {
  NO_APLICA, PENDIENTE, EMITIDO, PAGADO, VENCIDO
}
