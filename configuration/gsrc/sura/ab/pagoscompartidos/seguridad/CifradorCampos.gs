package sura.ab.pagoscompartidos.seguridad

uses java.lang.IllegalStateException
uses java.security.MessageDigest
uses java.security.SecureRandom
uses java.util.Arrays
uses javax.crypto.Cipher
uses javax.crypto.Mac
uses javax.crypto.spec.IvParameterSpec
uses javax.crypto.spec.SecretKeySpec
uses javax.xml.bind.DatatypeConverter

/**
 * Cifrado de campos sensibles en la base de datos (documento y nombre del afiliado).
 *
 * AES-128-CBC + HMAC-SHA256 (cifrar y luego autenticar): Java 1.7 no trae AES-GCM en SunJCE.
 * Formato: "v1:" + base64(iv[16] | cifrado | mac[32]). El IV es aleatorio: el mismo documento
 * cifra distinto cada vez. La llave sale de una variable de entorno; si falta, falla cerrado.
 * Un valor sin el prefijo "v1:" se devuelve tal cual (filas anteriores al cifrado).
 */
class CifradorCampos {
  static final var PREFIJO = "v1:"
  static final var IV_BYTES = 16
  static final var MAC_BYTES = 32
  static final var ALEATORIO = new SecureRandom()

  var _llaveCifrado : SecretKeySpec
  var _llaveMac : SecretKeySpec

  /** @param secreto llave maestra (variable de entorno PC_LLAVE_CIFRADO) */
  construct(secreto : String) {
    if (secreto == null or secreto.length() < 16) {
      throw new IllegalStateException("Llave de cifrado ausente o demasiado corta (PC_LLAVE_CIFRADO)")
    }
    // Dos llaves derivadas e independientes: una para cifrar y otra para autenticar.
    _llaveCifrado = new SecretKeySpec(Arrays.copyOf(sha256("cifrado:" + secreto), 16), "AES")
    _llaveMac = new SecretKeySpec(sha256("mac:" + secreto), "HmacSHA256")
  }

  function cifrar(texto : String) : String {
    if (texto == null) {
      return null
    }
    var iv = new byte[IV_BYTES]
    ALEATORIO.nextBytes(iv)
    var aes = Cipher.getInstance("AES/CBC/PKCS5Padding")
    aes.init(Cipher.ENCRYPT_MODE, _llaveCifrado, new IvParameterSpec(iv))
    var cifrado = aes.doFinal(texto.getBytes("UTF-8"))
    var cuerpo = concatenar(iv, cifrado)
    return PREFIJO + DatatypeConverter.printBase64Binary(concatenar(cuerpo, mac(cuerpo)))
  }

  function descifrar(valor : String) : String {
    if (valor == null or not valor.startsWith(PREFIJO)) {
      return valor
    }
    var datos = DatatypeConverter.parseBase64Binary(valor.substring(PREFIJO.length()))
    if (datos.length < IV_BYTES + MAC_BYTES + 16) {
      throw new IllegalStateException("Valor cifrado invalido")
    }
    var cuerpo = Arrays.copyOfRange(datos, 0, datos.length - MAC_BYTES)
    var macRecibido = Arrays.copyOfRange(datos, datos.length - MAC_BYTES, datos.length)
    if (not MessageDigest.isEqual(mac(cuerpo), macRecibido)) {
      throw new IllegalStateException("Valor cifrado alterado")
    }
    var aes = Cipher.getInstance("AES/CBC/PKCS5Padding")
    aes.init(Cipher.DECRYPT_MODE, _llaveCifrado, new IvParameterSpec(Arrays.copyOfRange(cuerpo, 0, IV_BYTES)))
    return new String(aes.doFinal(Arrays.copyOfRange(cuerpo, IV_BYTES, cuerpo.length)), "UTF-8")
  }

  private function mac(datos : byte[]) : byte[] {
    var m = Mac.getInstance("HmacSHA256")
    m.init(_llaveMac)
    return m.doFinal(datos)
  }

  private static function sha256(texto : String) : byte[] {
    return MessageDigest.getInstance("SHA-256").digest(texto.getBytes("UTF-8"))
  }

  private static function concatenar(a : byte[], b : byte[]) : byte[] {
    var r = Arrays.copyOf(a, a.length + b.length)
    java.lang.System.arraycopy(b, 0, r, a.length, b.length)
    return r
  }
}
