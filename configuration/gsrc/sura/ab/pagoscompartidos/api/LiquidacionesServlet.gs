package sura.ab.pagoscompartidos.api

uses gw.servlet.Servlet
uses gw.util.servlet.GosuServlet
uses java.lang.System
uses javax.servlet.http.HttpServletRequest
uses javax.servlet.http.HttpServletResponse
uses sura.ab.pagoscompartidos.config.ConfiguracionPagosCompartidos
uses sura.ab.pagoscompartidos.persistencia.RepositorioGuidewire
uses sura.ab.pagoscompartidos.seguridad.ValidadorTokenPortal
uses sura.ab.pagoscompartidos.servicio.LiquidacionService
uses sura.ab.pagoscompartidos.servicio.ResultadoLiquidar
uses sura.suite.gw.log.util.LoggerFactory

/**
 * POST /liquidaciones y GET /liquidaciones/{id}. URL local: http://localhost:<puerto>/ab/service/liquidaciones
 * Sin estado en memoria: cualquier instancia atiende cualquier peticion.
 * Los logs solo llevan id, resultado y duracion: nunca documento, diagnostico ni servicio.
 */
@Servlet(\ path : String -> path.matches("/liquidaciones(/[^/]+)?"))
class LiquidacionesServlet extends GosuServlet {
  static final var LOG = LoggerFactory.getIntegrationLogger()
  static final var PREFIJO_ID = "/liquidaciones/"

  var _servicio = new LiquidacionService(new RepositorioGuidewire())

  protected override function service(req : HttpServletRequest, resp : HttpServletResponse) {
    var inicio = System.currentTimeMillis()
    try {
      if (not ValidadorTokenPortal.esValido(req.getHeader("Authorization"), ConfiguracionPagosCompartidos.TokenPortal)) {
        Http.error(resp, 401, "NO_AUTORIZADO")
        return
      }
      var ruta = req.PathInfo
      if (req.Method == "POST" and ruta == "/liquidaciones") {
        crear(req, resp, inicio)
      } else if (req.Method == "GET" and ruta.startsWith(PREFIJO_ID)) {
        consultar(ruta.substring(PREFIJO_ID.length()), resp)
      } else {
        Http.error(resp, 405, "METODO_NO_PERMITIDO")
      }
    } catch (e : java.lang.Exception) {
      // Solo la clase de la excepcion: el mensaje podria contener valores de la solicitud.
      LOG.error("pagoscompartidos liquidaciones error=" + e.Class.Name + " dur_ms=" + (System.currentTimeMillis() - inicio))
      Http.error(resp, 500, "ERROR_INTERNO")
    }
  }

  private function crear(req : HttpServletRequest, resp : HttpServletResponse, inicio : long) {
    var bytes = Http.leerCuerpo(req)
    if (bytes == null) {
      Http.error(resp, 413, "CUERPO_DEMASIADO_GRANDE")
      return
    }
    var validacion = ValidadorSolicitud.validar(new String(bytes, "UTF-8"), req.getHeader("Idempotency-Key"))
    if (not validacion.EsValido) {
      Http.errores(resp, validacion.Errores)
      return
    }

    var resultado = _servicio.liquidar(validacion.Solicitud)
    var tipo = resultado.TipoResultado
    if (tipo == ResultadoLiquidar.Tipo.CREADA or tipo == ResultadoLiquidar.Tipo.REPETIDA) {
      var l = resultado.Liquidacion
      LOG.info("pagoscompartidos liquidacion id=" + l.Id + " resultado=" + tipo + " estado=" + l.Estado
          + " estadoPago=" + l.EstadoPago + " dur_ms=" + (System.currentTimeMillis() - inicio))
      if (tipo == ResultadoLiquidar.Tipo.REPETIDA) {
        resp.setHeader("Idempotent-Replayed", "true")
      }
      Http.responder(resp, 201, JsonLiquidacion.aJson(l))
    } else if (tipo == ResultadoLiquidar.Tipo.CONFLICTO_IDEMPOTENCIA) {
      Http.error(resp, 422, "IDEMPOTENCY_KEY_REUSADA")
    } else if (tipo == ResultadoLiquidar.Tipo.AFILIADO_NO_ENCONTRADO) {
      Http.error(resp, 404, "AFILIADO_NO_ENCONTRADO")
    } else {
      Http.error(resp, 404, "SERVICIO_NO_ENCONTRADO")
    }
  }

  private function consultar(id : String, resp : HttpServletResponse) {
    var l = _servicio.consultar(id)
    if (l == null) {
      Http.error(resp, 404, "LIQUIDACION_NO_ENCONTRADA")
      return
    }
    Http.responder(resp, 200, JsonLiquidacion.aJson(l))
  }
}
