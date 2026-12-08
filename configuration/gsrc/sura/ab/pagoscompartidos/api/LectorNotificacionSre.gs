package sura.ab.pagoscompartidos.api

uses com.google.gson.JsonParser
uses sura.ab.pagoscompartidos.dominio.EstadoPago

/**
 * Lee del cuerpo de la notificacion solo lo que el servicio necesita: referencia y estado.
 * numeroDocumento, nombrePagador y concepto se ignoran y nunca se registran en logs.
 *
 * La referencia se lee SIEMPRE como texto, llegue como "410020113845" o como 410020113845:
 * la version 4.2.0 del sistema anterior la trato como numero y eso causo el incidente.
 */
class LectorNotificacionSre {
  static final var PATRON_REFERENCIA = "\\d{12}"

  static class Notificacion {
    var _referencia : String as Referencia
    var _estado : EstadoPago as Estado
    var _error : String as Error
  }

  private construct() {
  }

  static function leer(cuerpo : String) : Notificacion {
    var n = new Notificacion()
    try {
      var json = new JsonParser().parse(cuerpo).getAsJsonObject()
      var ref = json.get("referencia")
      var est = json.get("estado")
      if (ref == null or not ref.isJsonPrimitive()) {
        n.Error = "referencia: obligatoria"
        return n
      }
      // getAsString conserva el texto literal del JSON (Gson guarda los numeros sin convertir).
      var referencia = ref.getAsString().trim()
      if (not referencia.matches(PATRON_REFERENCIA)) {
        n.Error = "referencia: deben ser exactamente 12 digitos"
        return n
      }
      var estado = (est == null or not est.isJsonPrimitive()) ? null : est.getAsString()
      if (estado != "PAGADO" and estado != "VENCIDO") {
        n.Error = "estado: debe ser PAGADO o VENCIDO"
        return n
      }
      n.Referencia = referencia
      n.Estado = EstadoPago.valueOf(estado)
    } catch (e : java.lang.RuntimeException) {
      n.Error = "cuerpo: debe ser un objeto JSON"
    }
    return n
  }
}
