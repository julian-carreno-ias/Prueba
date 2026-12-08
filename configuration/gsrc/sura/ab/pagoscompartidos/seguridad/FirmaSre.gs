package sura.ab.pagoscompartidos.seguridad

uses java.lang.Math
uses java.security.MessageDigest
uses javax.crypto.Mac
uses javax.crypto.spec.SecretKeySpec
uses javax.xml.bind.DatatypeConverter

/**
 * Firma de las notificaciones del SRE: HMAC-SHA256, en hexadecimal, de X-Sre-Fecha seguido del
 * cuerpo EXACTO recibido (bytes, sin volver a serializar el JSON).
 */
class FirmaSre {
  static final var ALGORITMO = "HmacSHA256"

  private construct() {
  }

  static function calcular(secreto : String, fecha : String, cuerpo : byte[]) : String {
    var mac = Mac.getInstance(ALGORITMO)
    mac.init(new SecretKeySpec(secreto.getBytes("UTF-8"), ALGORITMO))
    mac.update(fecha.getBytes("UTF-8"))
    mac.update(cuerpo)
    return DatatypeConverter.printHexBinary(mac.doFinal()).toLowerCase()
  }

  /**
   * @param fecha        valor de X-Sre-Fecha, ISO-8601 (supuesto S13 de DECISIONES.md)
   * @param ahoraMs      hora actual del servidor
   * @param toleranciaMs desfase maximo aceptado: una notificacion capturada no se puede repetir despues
   */
  static function esValida(secreto : String, fecha : String, cuerpo : byte[], firmaRecibida : String,
                           ahoraMs : long, toleranciaMs : long) : boolean {
    if (secreto == null or secreto.length() == 0 or fecha == null or firmaRecibida == null or cuerpo == null) {
      return false
    }
    var fechaMs : long = 0
    try {
      fechaMs = DatatypeConverter.parseDateTime(fecha).TimeInMillis
    } catch (e : java.lang.IllegalArgumentException) {
      return false
    }
    if (Math.abs(ahoraMs - fechaMs) > toleranciaMs) {
      return false
    }
    var esperada = calcular(secreto, fecha, cuerpo)
    // Comparacion en tiempo constante.
    return MessageDigest.isEqual(esperada.getBytes("UTF-8"), firmaRecibida.trim().toLowerCase().getBytes("UTF-8"))
  }
}
