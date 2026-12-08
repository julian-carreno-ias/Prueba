package sura.ab.pagoscompartidos.integracion

uses java.io.IOException
uses java.net.HttpURLConnection
uses java.net.URL
uses java.util.LinkedHashMap
uses sura.ab.pagoscompartidos.api.JsonLiquidacion
uses sura.ab.pagoscompartidos.dominio.Fechas
uses sura.suite.gw.log.util.LoggerFactory

/**
 * POST /sre/v2/cupones con tiempos maximos cortos.
 *
 * El portal corta a los 2 s y la meta es p95 <= 500 ms, mientras el SRE tiene p99 de 5 s: no se
 * espera al SRE mas alla del tiempo maximo. Si no responde, la liquidacion queda PENDIENTE y el
 * reintento usa la MISMA referencia, asi un cupon emitido "a escondidas" responde 409 y no se duplica.
 * Los logs solo llevan referencia, codigo HTTP y duracion: nunca documento ni nombre.
 */
class SreHttpClient implements ClienteSre {
  static final var LOG = LoggerFactory.getIntegrationLogger()

  var _urlBase : String
  var _apiKey : String
  var _timeoutConexionMs : int
  var _timeoutLecturaMs : int

  construct(urlBase : String, apiKey : String, timeoutConexionMs : int, timeoutLecturaMs : int) {
    _urlBase = urlBase
    _apiKey = apiKey
    _timeoutConexionMs = timeoutConexionMs
    _timeoutLecturaMs = timeoutLecturaMs
  }

  override function emitir(s : SolicitudCupon) : ResultadoEmision {
    var inicio = java.lang.System.currentTimeMillis()
    var codigo = -1
    try {
      var con = new URL(_urlBase + "/cupones").openConnection() as HttpURLConnection
      con.setRequestMethod("POST")
      con.setConnectTimeout(_timeoutConexionMs)
      con.setReadTimeout(_timeoutLecturaMs)
      con.setDoOutput(true)
      con.setRequestProperty("Content-Type", "application/json;charset=UTF-8")
      con.setRequestProperty("X-Api-Key", _apiKey)
      var salida = con.OutputStream
      salida.write(cuerpo(s).getBytes("UTF-8"))
      salida.close()
      codigo = con.ResponseCode
      con.disconnect()
      return clasificar(codigo)
    } catch (e : IOException) {
      // Incluye SocketTimeoutException: el cupon pudo quedar emitido.
      return ResultadoEmision.NO_DISPONIBLE
    } finally {
      LOG.info("pagoscompartidos sre emitir referencia=" + s.Referencia + " http=" + codigo
          + " dur_ms=" + (java.lang.System.currentTimeMillis() - inicio))
    }
  }

  /** Cuerpo exacto del contrato de la seccion 4.2. */
  static function cuerpo(s : SolicitudCupon) : String {
    var m = new LinkedHashMap<String, Object>()
    m.put("referencia", s.Referencia)
    m.put("tipoDocumento", s.TipoDocumento)
    m.put("numeroDocumento", s.NumeroDocumento)
    m.put("nombrePagador", s.NombrePagador)
    m.put("valor", s.Valor)
    m.put("fechaLimite", Fechas.formatear(s.FechaLimite))
    m.put("concepto", s.Concepto)
    return JsonLiquidacion.aTexto(m)
  }

  static function clasificar(codigo : int) : ResultadoEmision {
    if (codigo == 201) {
      return ResultadoEmision.EMITIDO
    }
    if (codigo == 409) {
      return ResultadoEmision.YA_EXISTIA
    }
    if (codigo == 400 or codigo == 422) {
      return ResultadoEmision.RECHAZADO
    }
    return ResultadoEmision.NO_DISPONIBLE
  }
}
