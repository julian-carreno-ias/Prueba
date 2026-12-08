package sura.ab.pagoscompartidos.api

uses com.google.gson.JsonElement
uses com.google.gson.JsonObject
uses com.google.gson.JsonParser
uses java.math.BigDecimal
uses java.security.MessageDigest
uses java.util.ArrayList
uses java.util.List
uses javax.xml.bind.DatatypeConverter
uses sura.ab.pagoscompartidos.dominio.Fechas
uses sura.ab.pagoscompartidos.servicio.SolicitudLiquidacion

/**
 * Valida el cuerpo y la Idempotency-Key de POST /liquidaciones (400 si algo falla).
 * Los mensajes de error nombran el campo, nunca repiten el valor recibido (podria ser sensible).
 */
class ValidadorSolicitud {
  static final var PATRON_ID = "[A-Za-z0-9-]{1,40}"
  static final var PATRON_UUID = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
  /** CIE-10: letra, dos digitos y subcategoria opcional (A09, J18.9, S7200). */
  static final var PATRON_CIE10 = "[A-Z][0-9]{2}(\\.?[0-9A-Z]{1,4})?"
  static final var CANTIDAD_MINIMA = 1
  static final var CANTIDAD_MAXIMA = 30

  static class Resultado {
    var _errores : List<String> as readonly Errores = new ArrayList<String>()
    var _solicitud : SolicitudLiquidacion as Solicitud

    property get EsValido() : boolean {
      return _errores.Empty
    }
  }

  private construct() {
  }

  static function validar(cuerpo : String, llaveIdempotencia : String) : Resultado {
    var r = new Resultado()

    if (llaveIdempotencia == null or not llaveIdempotencia.matches(PATRON_UUID)) {
      r.Errores.add("Idempotency-Key: debe ser un UUID")
    }

    var json = parsearObjeto(cuerpo)
    if (json == null) {
      r.Errores.add("cuerpo: debe ser un objeto JSON")
      return r
    }

    var afiliadoId = texto(json, "afiliadoId", PATRON_ID, r)
    var codigoServicio = texto(json, "codigoServicio", PATRON_ID, r)
    var eventoId = texto(json, "eventoId", PATRON_ID, r)
    var codigoIps = texto(json, "codigoIps", PATRON_ID, r)
    var diagnostico = texto(json, "diagnosticoCie10", PATRON_CIE10, r)
    var fechaTexto = texto(json, "fechaServicio", "\\d{4}-\\d{2}-\\d{2}", r)
    var fecha = fechaTexto == null ? null : Fechas.parsear(fechaTexto)
    if (fechaTexto != null and fecha == null) {
      r.Errores.add("fechaServicio: no es una fecha valida (yyyy-MM-dd)")
    }
    var cantidad = leerCantidad(json, r)

    if (r.EsValido) {
      var s = new SolicitudLiquidacion()
      s.AfiliadoId = afiliadoId
      s.CodigoServicio = codigoServicio
      s.EventoId = eventoId
      s.CodigoIps = codigoIps
      s.DiagnosticoCie10 = diagnostico
      s.FechaServicio = fecha
      s.Cantidad = cantidad
      s.LlaveIdempotencia = llaveIdempotencia.toLowerCase()
      s.HashSolicitud = hash({afiliadoId, codigoServicio, cantidad as String, eventoId, fechaTexto, codigoIps, diagnostico})
      r.Solicitud = s
    }
    return r
  }

  private static function parsearObjeto(cuerpo : String) : JsonObject {
    if (cuerpo == null) {
      return null
    }
    try {
      var e = new JsonParser().parse(cuerpo)
      return e.isJsonObject() ? e.getAsJsonObject() : null
    } catch (ex : java.lang.RuntimeException) {
      return null
    }
  }

  private static function texto(json : JsonObject, campo : String, patron : String, r : Resultado) : String {
    var e = json.get(campo)
    if (not esTexto(e)) {
      r.Errores.add(campo + ": obligatorio, texto")
      return null
    }
    var valor = e.getAsString().trim()
    if (not valor.matches(patron)) {
      r.Errores.add(campo + ": formato invalido")
      return null
    }
    return valor
  }

  /** Entero JSON de 1 a 30. Rechaza 1.5, "2" (texto) y valores fuera de rango. */
  private static function leerCantidad(json : JsonObject, r : Resultado) : int {
    var e = json.get("cantidad")
    if (e == null or not e.isJsonPrimitive() or not e.getAsJsonPrimitive().isNumber()) {
      r.Errores.add("cantidad: obligatorio, numero entero")
      return 0
    }
    var valor : BigDecimal
    try {
      valor = e.getAsBigDecimal()
    } catch (ex : java.lang.NumberFormatException) {
      r.Errores.add("cantidad: obligatorio, numero entero")
      return 0
    }
    if (valor.signum() != 0 and valor.stripTrailingZeros().scale() > 0) {
      r.Errores.add("cantidad: debe ser un numero entero")
      return 0
    }
    if (valor.compareTo(BigDecimal.valueOf(CANTIDAD_MINIMA)) < 0 or valor.compareTo(BigDecimal.valueOf(CANTIDAD_MAXIMA)) > 0) {
      r.Errores.add("cantidad: debe estar entre " + CANTIDAD_MINIMA + " y " + CANTIDAD_MAXIMA)
      return 0
    }
    return valor.intValue()
  }

  private static function esTexto(e : JsonElement) : boolean {
    return e != null and e.isJsonPrimitive() and e.getAsJsonPrimitive().isString()
  }

  /** SHA-256 de los campos normalizados: detecta reuso de la llave con otro cuerpo sin guardar el cuerpo. */
  private static function hash(campos : List<String>) : String {
    var md = MessageDigest.getInstance("SHA-256")
    for (c in campos) {
      md.update(c.getBytes("UTF-8"))
      md.update(0 as byte)
    }
    return DatatypeConverter.printHexBinary(md.digest()).toLowerCase()
  }
}
