package sura.ab.pagoscompartidos.config

uses java.lang.System

/**
 * Secretos y parametros, solo desde variables de entorno (nunca en el codigo ni en archivos
 * versionados). Si un secreto falta, el servicio falla cerrado (401 o error al cifrar).
 */
class ConfiguracionPagosCompartidos {

  /** Token de servicio del portal de IPS (encabezado Authorization: Bearer ...). */
  static final var VAR_TOKEN_PORTAL = "PC_TOKEN_PORTAL"
  /** Secreto compartido con el SRE para la firma HMAC-SHA256 de las notificaciones. */
  static final var VAR_SECRETO_SRE = "PC_SRE_SECRETO_NOTIFICACIONES"
  /** Desfase maximo aceptado entre X-Sre-Fecha y la hora del servidor (anti-repeticion). */
  static final var VAR_TOLERANCIA_FIRMA_S = "PC_SRE_TOLERANCIA_FIRMA_S"
  /** URL base del SRE, p. ej. http://localhost:8090/sre/v2 */
  static final var VAR_SRE_URL = "PC_SRE_URL"
  /** Llave de API del SRE (encabezado X-Api-Key). */
  static final var VAR_SRE_API_KEY = "PC_SRE_API_KEY"
  /** Tiempo maximo de espera de la respuesta del SRE dentro de POST /liquidaciones. */
  static final var VAR_SRE_TIMEOUT_MS = "PC_SRE_TIMEOUT_MS"
  /** Solicitudes por segundo al SRE por instancia (3 instancias x 3 = 9 < 10 permitidas). */
  static final var VAR_SRE_TASA = "PC_SRE_TASA_POR_INSTANCIA"
  /** Llave maestra para cifrar documento y nombre del afiliado en la base de datos. */
  static final var VAR_LLAVE_CIFRADO = "PC_LLAVE_CIFRADO"

  private construct() {
  }

  static property get TokenPortal() : String {
    return System.getenv(VAR_TOKEN_PORTAL)
  }

  static property get SecretoNotificacionesSre() : String {
    return System.getenv(VAR_SECRETO_SRE)
  }

  static property get ToleranciaFirmaMs() : long {
    return entero(VAR_TOLERANCIA_FIRMA_S, 300) * 1000
  }

  static property get SreUrl() : String {
    var valor = System.getenv(VAR_SRE_URL)
    return valor == null ? "http://localhost:8090/sre/v2" : valor
  }

  static property get SreApiKey() : String {
    return System.getenv(VAR_SRE_API_KEY)
  }

  static property get SreTimeoutMs() : int {
    return entero(VAR_SRE_TIMEOUT_MS, 400) as int
  }

  static property get SreTasaPorInstancia() : int {
    return entero(VAR_SRE_TASA, 3) as int
  }

  static property get LlaveCifrado() : String {
    return System.getenv(VAR_LLAVE_CIFRADO)
  }

  private static function entero(variable : String, porDefecto : long) : long {
    var valor = System.getenv(variable)
    return valor == null ? porDefecto : java.lang.Long.parseLong(valor.trim())
  }
}
