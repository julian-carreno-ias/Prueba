package sura.ab.pagoscompartidos.seguridad

uses java.security.MessageDigest

/**
 * Valida el token de servicio del portal de IPS (Authorization: Bearer <token>).
 * Compara los SHA-256 en tiempo constante: no filtra por tiempo ni el contenido ni la longitud.
 */
class ValidadorTokenPortal {
  static final var PREFIJO = "Bearer "

  private construct() {
  }

  static function esValido(authorization : String, tokenEsperado : String) : boolean {
    if (tokenEsperado == null or tokenEsperado.trim().length() == 0) {
      return false // sin configurar: falla cerrada
    }
    if (authorization == null or not authorization.startsWith(PREFIJO)) {
      return false
    }
    var recibido = authorization.substring(PREFIJO.length()).trim()
    return MessageDigest.isEqual(sha256(recibido), sha256(tokenEsperado))
  }

  private static function sha256(texto : String) : byte[] {
    return MessageDigest.getInstance("SHA-256").digest(texto.getBytes("UTF-8"))
  }
}
