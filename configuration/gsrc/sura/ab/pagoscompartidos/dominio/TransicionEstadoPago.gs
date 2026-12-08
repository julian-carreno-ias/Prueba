package sura.ab.pagoscompartidos.dominio

/**
 * Maquina de estados del pago ante una notificacion del SRE.
 *
 * El SRE no garantiza el orden de entrega y reintenta durante 24 horas, por eso:
 *  - PAGADO es terminal: un VENCIDO que llega despues no lo cambia (incidente del 17-nov: 1.214 casos).
 *  - Un PAGADO que llega despues de un VENCIDO si se aplica (el afiliado pago antes del vencimiento).
 *  - Repetir la misma notificacion no cambia nada (idempotente).
 */
class TransicionEstadoPago {

  private construct() {
  }

  /**
   * @return el nuevo estado, o null si la notificacion no debe cambiar el estado actual.
   */
  static function siguiente(actual : EstadoPago, notificado : EstadoPago) : EstadoPago {
    if (actual == notificado) {
      return null
    }
    if (actual == EstadoPago.PAGADO or actual == EstadoPago.NO_APLICA) {
      return null
    }
    if (notificado == EstadoPago.PAGADO or notificado == EstadoPago.VENCIDO) {
      return notificado
    }
    return null
  }
}
