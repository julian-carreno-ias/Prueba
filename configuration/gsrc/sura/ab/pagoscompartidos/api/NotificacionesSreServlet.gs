package sura.ab.pagoscompartidos.api

uses gw.servlet.Servlet
uses gw.util.servlet.GosuServlet
uses java.lang.System
uses java.util.LinkedHashMap
uses javax.servlet.http.HttpServletRequest
uses javax.servlet.http.HttpServletResponse
uses sura.ab.pagoscompartidos.config.ConfiguracionPagosCompartidos
uses sura.ab.pagoscompartidos.persistencia.RepositorioGuidewire
uses sura.ab.pagoscompartidos.seguridad.FirmaSre
uses sura.ab.pagoscompartidos.servicio.NotificacionService
uses sura.suite.gw.log.util.LoggerFactory

/**
 * POST /recaudo/notificaciones. URL local: http://localhost:<puerto>/ab/service/recaudo/notificaciones
 *
 * Orden: 1) leer bytes exactos, 2) validar firma HMAC (401), 3) leer referencia y estado (400),
 * 4) aplicar la transicion (200). El cuerpo NUNCA se registra en logs: trae documento, nombre y
 * concepto del pagador (la version 4.2.0 del sistema anterior lo registraba).
 */
@Servlet(\ path : String -> path == "/recaudo/notificaciones")
class NotificacionesSreServlet extends GosuServlet {
  static final var LOG = LoggerFactory.getIntegrationLogger()

  var _servicio = new NotificacionService(new RepositorioGuidewire())

  protected override function service(req : HttpServletRequest, resp : HttpServletResponse) {
    var inicio = System.currentTimeMillis()
    try {
      if (req.Method != "POST") {
        Http.error(resp, 405, "METODO_NO_PERMITIDO")
        return
      }
      var bytes = Http.leerCuerpo(req)
      if (bytes == null) {
        Http.error(resp, 413, "CUERPO_DEMASIADO_GRANDE")
        return
      }
      var firmaValida = FirmaSre.esValida(ConfiguracionPagosCompartidos.SecretoNotificacionesSre,
          req.getHeader("X-Sre-Fecha"), bytes, req.getHeader("X-Sre-Firma"),
          System.currentTimeMillis(), ConfiguracionPagosCompartidos.ToleranciaFirmaMs)
      if (not firmaValida) {
        LOG.warn("pagoscompartidos notificacion firma_invalida")
        Http.error(resp, 401, "FIRMA_INVALIDA")
        return
      }

      var n = LectorNotificacionSre.leer(new String(bytes, "UTF-8"))
      if (n.Error != null) {
        Http.errores(resp, {n.Error})
        return
      }

      var resultado = _servicio.registrar(n.Referencia, n.Estado)
      // La referencia del cupon no es dato sensible (no identifica a la persona sin la base).
      LOG.info("pagoscompartidos notificacion referencia=" + n.Referencia + " estado=" + n.Estado
          + " resultado=" + resultado + " dur_ms=" + (System.currentTimeMillis() - inicio))
      var cuerpo = new LinkedHashMap<String, Object>()
      cuerpo.put("resultado", resultado.name())
      Http.responder(resp, 200, JsonLiquidacion.aTexto(cuerpo))
    } catch (e : java.lang.Exception) {
      LOG.error("pagoscompartidos notificacion error=" + e.Class.Name + " dur_ms=" + (System.currentTimeMillis() - inicio))
      // 5xx: el SRE reintentara la misma notificacion (es idempotente).
      Http.error(resp, 500, "ERROR_INTERNO")
    }
  }
}
