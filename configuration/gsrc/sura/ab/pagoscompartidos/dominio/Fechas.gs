package sura.ab.pagoscompartidos.dominio

uses java.text.SimpleDateFormat
uses java.util.Calendar
uses java.util.Date
uses java.util.TimeZone

/**
 * Fechas de negocio (solo fecha, hora de Colombia). SimpleDateFormat no es seguro entre
 * hilos: se crea uno por llamada.
 */
class Fechas {
  public static final var ZONA : TimeZone = TimeZone.getTimeZone("America/Bogota")
  static final var FORMATO = "yyyy-MM-dd"

  private construct() {
  }

  /**
   * @return la fecha, o null si el texto no es una fecha valida yyyy-MM-dd (p. ej. 2026-02-30).
   */
  static function parsear(texto : String) : Date {
    if (texto == null or not texto.matches("\\d{4}-\\d{2}-\\d{2}")) {
      return null
    }
    try {
      return formateador().parse(texto)
    } catch (e : java.text.ParseException) {
      return null
    }
  }

  /** Hoy a medianoche, hora de Colombia. */
  static function hoy() : Date {
    return parsear(formatear(new Date()))
  }

  static function formatear(fecha : Date) : String {
    return fecha == null ? null : formateador().format(fecha)
  }

  static function anio(fecha : Date) : int {
    var cal = Calendar.getInstance(ZONA)
    cal.setTime(fecha)
    return cal.get(Calendar.YEAR)
  }

  /** Primer dia del anio, a medianoche. */
  static function inicioDeAnio(anio : int) : Date {
    var cal = Calendar.getInstance(ZONA)
    cal.clear()
    cal.set(anio, Calendar.JANUARY, 1)
    return cal.getTime()
  }

  private static function formateador() : SimpleDateFormat {
    var f = new SimpleDateFormat(FORMATO)
    f.setLenient(false)
    f.setTimeZone(ZONA)
    return f
  }
}
