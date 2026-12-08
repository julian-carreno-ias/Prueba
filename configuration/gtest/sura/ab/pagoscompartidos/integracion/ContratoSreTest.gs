package sura.ab.pagoscompartidos.integracion

uses com.google.gson.JsonObject
uses com.google.gson.JsonParser
uses com.sun.net.httpserver.HttpExchange
uses com.sun.net.httpserver.HttpServer
uses gw.testharness.RunLevel
uses gw.testharness.TestBase
uses java.io.ByteArrayOutputStream
uses java.net.InetSocketAddress
uses java.util.Calendar
uses java.util.Date
uses javax.crypto.Mac
uses javax.crypto.spec.SecretKeySpec
uses javax.xml.bind.DatatypeConverter
uses sura.ab.pagoscompartidos.api.LectorNotificacionSre
uses sura.ab.pagoscompartidos.dominio.EstadoPago
uses sura.ab.pagoscompartidos.dominio.Fechas
uses sura.ab.pagoscompartidos.dominio.ReglasCupon
uses sura.ab.pagoscompartidos.seguridad.FirmaSre

/**
 * Prueba de contrato con el SRE (seccion 4.2), en los dos sentidos:
 *  1. Llamadas de nuestro servicio al SRE: un SRE falso por HTTP real verifica metodo, ruta,
 *     encabezados y cuerpo de POST /sre/v2/cupones, y nuestro cliente interpreta cada respuesta.
 *  2. Notificaciones del SRE a nuestro servicio: un mensaje armado y firmado exactamente como lo
 *     describe el contrato (firma calculada aqui, sin usar nuestro codigo) es aceptado y leido.
 */
@RunLevel(NONE)
class ContratoSreTest extends TestBase {
  static final var API_KEY = "llave-api-contrato"
  static final var CAMPOS_CUPON = {"referencia", "tipoDocumento", "numeroDocumento", "nombrePagador", "valor", "fechaLimite", "concepto"}

  var _servidor : HttpServer
  var _codigo = 201
  var _demoraMs = 0
  var _metodo : String
  var _ruta : String
  var _apiKey : String
  var _tipoContenido : String
  var _cuerpo : String

  override function beforeMethod() {
    super.beforeMethod()
    _servidor = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0)
    _servidor.createContext("/sre/v2/cupones", \ ex : HttpExchange -> responder(ex))
    _servidor.start()
  }

  override function afterMethod(possibleException : java.lang.Throwable) {
    _servidor.stop(0)
    super.afterMethod(possibleException)
  }

  // ---- 1. Nuestro servicio -> SRE ----

  function testPeticionCumpleElContratoDeEmision() {
    assertEquals(ResultadoEmision.EMITIDO, cliente(2000).emitir(solicitud()))
    assertEquals("POST", _metodo)
    assertEquals("/sre/v2/cupones", _ruta)
    assertEquals(API_KEY, _apiKey)
    assertTrue(_tipoContenido.startsWith("application/json"))

    var json = new JsonParser().parse(_cuerpo).getAsJsonObject()
    // Exactamente los campos del contrato: nada de servicio, diagnostico ni evento.
    assertEquals(CAMPOS_CUPON.size(), json.entrySet().size())
    for (campo in CAMPOS_CUPON) {
      assertTrue("falta " + campo, json.has(campo))
    }
    assertTrue(json.get("referencia").getAsJsonPrimitive().isString())
    assertTrue(json.get("referencia").getAsString().matches("[0-9]{12}"))
    assertTrue(json.get("valor").getAsJsonPrimitive().isNumber())
    assertTrue(json.get("valor").getAsInt() > 0)
    assertTrue(json.get("nombrePagador").getAsString().length() <= 60)
    assertTrue(json.get("concepto").getAsString().length() <= 30)
    var limite = Fechas.parsear(json.get("fechaLimite").getAsString())
    assertNotNull(limite)
    assertFalse(limite.after(sumarDias(Fechas.hoy(), 5)))
  }

  function testConceptoYNombreRespetanLosLimitesAunqueLosDatosSeanLargos() {
    var s = new SolicitudCupon("410020000001", "CC", "123", repetir("Nombre Muy Largo ", 10), 1000,
        Fechas.hoy(), ReglasCupon.concepto("LQ-123456789012345"))
    cliente(2000).emitir(new SolicitudCupon(s.Referencia, s.TipoDocumento, s.NumeroDocumento,
        ReglasCupon.nombrePagador(s.NombrePagador), s.Valor, s.FechaLimite, s.Concepto))
    var json = new JsonParser().parse(_cuerpo).getAsJsonObject()
    assertEquals(60, json.get("nombrePagador").getAsString().length())
    assertTrue(json.get("concepto").getAsString().length() <= 30)
  }

  function testRespuestasDelSreSegunContrato() {
    _codigo = 409
    assertEquals(ResultadoEmision.YA_EXISTIA, cliente(2000).emitir(solicitud()))
    _codigo = 422
    assertEquals(ResultadoEmision.RECHAZADO, cliente(2000).emitir(solicitud()))
    _codigo = 400
    assertEquals(ResultadoEmision.RECHAZADO, cliente(2000).emitir(solicitud()))
    _codigo = 503
    assertEquals(ResultadoEmision.NO_DISPONIBLE, cliente(2000).emitir(solicitud()))
  }

  function testSreLentoSeCortaPorTiempoYQuedaParaReintento() {
    _demoraMs = 1500
    var inicio = java.lang.System.currentTimeMillis()
    assertEquals(ResultadoEmision.NO_DISPONIBLE, cliente(300).emitir(solicitud()))
    assertTrue(java.lang.System.currentTimeMillis() - inicio < 1200)
  }

  function testSreInalcanzable() {
    var c = new SreHttpClient("http://127.0.0.1:1/sre/v2", API_KEY, 200, 300)
    assertEquals(ResultadoEmision.NO_DISPONIBLE, c.emitir(solicitud()))
  }

  // ---- 2. SRE -> nuestro servicio (notificaciones) ----

  function testNotificacionDelContratoEsAceptadaYLeida() {
    var secreto = "secreto-contrato"
    var fecha = "2026-11-17T05:50:13-05:00"
    // Cuerpo con todos los campos del contrato; referencia como numero, como llego en produccion.
    var cuerpo = "{\"notificacionId\":\"N-88120417\",\"cuponId\":\"C-1\",\"referencia\":410020113845,"
        + "\"estado\":\"PAGADO\",\"fechaEvento\":\"2026-11-16T15:20:00-05:00\",\"valorPagado\":8304,"
        + "\"numeroDocumento\":\"1019456221\",\"nombrePagador\":\"Prueba\",\"concepto\":\"Pago compartido\"}"
    var bytes = cuerpo.getBytes("UTF-8")
    // Firma segun el contrato, calculada aqui: HMAC-SHA256 hex de X-Sre-Fecha + cuerpo exacto.
    var mac = Mac.getInstance("HmacSHA256")
    mac.init(new SecretKeySpec(secreto.getBytes("UTF-8"), "HmacSHA256"))
    mac.update((fecha + cuerpo).getBytes("UTF-8"))
    var firma = DatatypeConverter.printHexBinary(mac.doFinal()).toLowerCase()
    var ahora = DatatypeConverter.parseDateTime(fecha).TimeInMillis

    assertTrue(FirmaSre.esValida(secreto, fecha, bytes, firma, ahora, 300000))
    var n = LectorNotificacionSre.leer(cuerpo)
    assertEquals("410020113845", n.Referencia)
    assertEquals(EstadoPago.PAGADO, n.Estado)

    // Un solo byte distinto invalida la firma.
    assertFalse(FirmaSre.esValida(secreto, fecha, cuerpo.replace("8304", "8305").getBytes("UTF-8"), firma, ahora, 300000))
  }

  function testNotificacionVencidaDelContrato() {
    var n = LectorNotificacionSre.leer("{\"notificacionId\":\"N-2\",\"cuponId\":\"C-2\",\"referencia\":\"410020160418\",\"estado\":\"VENCIDO\",\"fechaEvento\":\"2026-11-17T00:00:00-05:00\",\"valorPagado\":0}")
    assertNull(n.Error)
    assertEquals(EstadoPago.VENCIDO, n.Estado)
  }

  // ---- utilidades ----

  private function responder(ex : HttpExchange) {
    _metodo = ex.RequestMethod
    _ruta = ex.RequestURI.Path
    _apiKey = ex.RequestHeaders.getFirst("X-Api-Key")
    _tipoContenido = ex.RequestHeaders.getFirst("Content-Type")
    var entrada = ex.RequestBody
    var salida = new ByteArrayOutputStream()
    var b = entrada.read()
    while (b != -1) {
      salida.write(b)
      b = entrada.read()
    }
    _cuerpo = new String(salida.toByteArray(), "UTF-8")
    if (_demoraMs > 0) {
      java.lang.Thread.sleep(_demoraMs)
    }
    var respuesta = (_codigo == 201 ? "{\"cuponId\":\"C-1\",\"estado\":\"EMITIDO\"}" : "{}").getBytes("UTF-8")
    try {
      ex.sendResponseHeaders(_codigo, respuesta.length)
      ex.ResponseBody.write(respuesta)
    } catch (e : java.io.IOException) {
      // El cliente ya corto por tiempo.
    }
    ex.close()
  }

  private function cliente(timeoutMs : int) : SreHttpClient {
    return new SreHttpClient("http://127.0.0.1:" + _servidor.Address.Port + "/sre/v2", API_KEY, 500, timeoutMs)
  }

  private function solicitud() : SolicitudCupon {
    return new SolicitudCupon("410020000001", "CC", "1022334455", "Martin Gil Romero", 8304,
        ReglasCupon.fechaLimite(Fechas.hoy(), sumarDias(Fechas.hoy(), 10)), ReglasCupon.concepto("LQ-1000"))
  }

  private function sumarDias(fecha : Date, dias : int) : Date {
    var cal = Calendar.getInstance(Fechas.ZONA)
    cal.setTime(fecha)
    cal.add(Calendar.DAY_OF_MONTH, dias)
    return cal.getTime()
  }

  private static function repetir(texto : String, veces : int) : String {
    var sb = new java.lang.StringBuilder()
    for (i in 0..|veces) {
      sb.append(texto)
    }
    return sb.toString()
  }
}
