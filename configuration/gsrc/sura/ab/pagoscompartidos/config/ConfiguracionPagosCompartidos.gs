package sura.ab.pagoscompartidos.config

uses java.lang.System

/**
 * Secretos y parametros, solo desde variables de entorno (nunca en el codigo ni en archivos
 * versionados). Si un secreto falta, los endpoints responden 401: falla cerrada.
 */
class ConfiguracionPagosCompartidos {

  /** Token de servicio del portal de IPS (encabezado Authorization: Bearer ...). */
  static final var VAR_TOKEN_PORTAL = "PC_TOKEN_PORTAL"
  /** Secreto compartido con el SRE para la firma HMAC-SHA256 de las notificaciones. */
  static final var VAR_SECRETO_SRE = "PC_SRE_SECRETO_NOTIFICACIONES"
  /** Desfase maximo aceptado entre X-Sre-Fecha y la hora del servidor (anti-repeticion). */
  static final var VAR_TOLERANCIA_FIRMA_S = "PC_SRE_TOLERANCIA_FIRMA_S"

  private construct() {
  }

  static property get TokenPortal() : String {
    return System.getenv(VAR_TOKEN_PORTAL)
  }

  static property get SecretoNotificacionesSre() : String {
    return System.getenv(VAR_SECRETO_SRE)
  }

  static property get ToleranciaFirmaMs() : long {
    var valor = System.getenv(VAR_TOLERANCIA_FIRMA_S)
    var segundos : long = 300
    if (valor != null) {
      segundos = java.lang.Long.parseLong(valor)
    }
    return segundos * 1000
  }
}
