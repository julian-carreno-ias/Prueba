package sura.ab.pagoscompartidos.api

uses java.io.ByteArrayOutputStream
uses java.util.LinkedHashMap
uses java.util.List
uses javax.servlet.http.HttpServletRequest
uses javax.servlet.http.HttpServletResponse

/**
 * Utilidades HTTP comunes a los servlets del servicio.
 */
class Http {
  /** Ningun cuerpo valido del contrato se acerca a este tamanio; evita leer cuerpos enormes. */
  static final var MAX_CUERPO_BYTES = 16 * 1024

  private construct() {
  }

  /** @return los bytes exactos del cuerpo, o null si supera el maximo. */
  static function leerCuerpo(req : HttpServletRequest) : byte[] {
    var entrada = req.InputStream
    var salida = new ByteArrayOutputStream()
    var buffer = new byte[4096]
    var n = entrada.read(buffer)
    while (n != -1) {
      salida.write(buffer, 0, n)
      if (salida.size() > MAX_CUERPO_BYTES) {
        return null
      }
      n = entrada.read(buffer)
    }
    return salida.toByteArray()
  }

  static function responder(resp : HttpServletResponse, estado : int, json : String) {
    resp.setStatus(estado)
    resp.setContentType("application/json;charset=UTF-8")
    resp.setHeader("Cache-Control", "no-store")
    var w = resp.Writer
    w.write(json)
    w.flush()
  }

  static function error(resp : HttpServletResponse, estado : int, codigo : String) {
    var m = new LinkedHashMap<String, Object>()
    m.put("error", codigo)
    responder(resp, estado, JsonLiquidacion.aTexto(m))
  }

  static function errores(resp : HttpServletResponse, lista : List<String>) {
    var m = new LinkedHashMap<String, Object>()
    m.put("error", "SOLICITUD_INVALIDA")
    m.put("errores", lista)
    responder(resp, 400, JsonLiquidacion.aTexto(m))
  }
}
