package sura.ab.pagoscompartidos.dominio

uses java.lang.Math
uses java.util.Calendar
uses java.util.Date

/**
 * Reglas del cupon SRE (contrato de la seccion 4.2) y minimizacion de datos hacia el banco.
 */
class ReglasCupon {
  /** El SRE acepta fechaLimite hasta 5 dias despues de la emision. */
  static final var MAX_DIAS_VIGENCIA = 5
  static final var MAX_NOMBRE_PAGADOR = 60
  static final var MAX_CONCEPTO = 30

  private construct() {
  }

  /**
   * La menor entre la fecha de servicio y hoy + 5 dias, y nunca antes de hoy:
   * el afiliado debe pagar antes de recibir el servicio (supuesto S15).
   */
  static function fechaLimite(hoy : Date, fechaServicio : Date) : Date {
    var maxima = sumarDias(hoy, MAX_DIAS_VIGENCIA)
    var limite = fechaServicio.before(maxima) ? fechaServicio : maxima
    return limite.before(hoy) ? hoy : limite
  }

  /**
   * El concepto se imprime en el extracto bancario del pagador: NUNCA el servicio ni el
   * diagnostico (Ley 1581). Solo el id de la liquidacion para conciliar.
   */
  static function concepto(liquidacionId : String) : String {
    return recortar("Pago compartido " + liquidacionId, MAX_CONCEPTO)
  }

  static function nombrePagador(nombre : String) : String {
    return recortar(nombre, MAX_NOMBRE_PAGADOR)
  }

  /** Requiere cupon: liquidacion vigente con pago compartido mayor que 0. */
  static function requiereCupon(l : Liquidacion) : boolean {
    return l.Estado == EstadoLiquidacion.VIGENTE and l.ValorCobro > 0
  }

  /** Espera exponencial para reintentar la emision: 15 s, 30 s, 1 min ... hasta 10 min. */
  static function esperaReintentoMs(intento : int) : long {
    var exponente = Math.min(Math.max(intento - 1, 0), 6)
    var espera : long = 15000 * (1 << exponente)
    return Math.min(espera, 600000 as long)
  }

  private static function recortar(texto : String, maximo : int) : String {
    if (texto == null) {
      return null
    }
    var t = texto.trim()
    return t.length() <= maximo ? t : t.substring(0, maximo)
  }

  private static function sumarDias(fecha : Date, dias : int) : Date {
    var cal = Calendar.getInstance(Fechas.ZONA)
    cal.setTime(fecha)
    cal.add(Calendar.DAY_OF_MONTH, dias)
    return cal.getTime()
  }
}
