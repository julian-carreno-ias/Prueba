package sura.ab.pagoscompartidos.config

uses sura.ab.pagoscompartidos.integracion.LimitadorTasa
uses sura.ab.pagoscompartidos.integracion.SreHttpClient
uses sura.ab.pagoscompartidos.persistencia.RepositorioGuidewire
uses sura.ab.pagoscompartidos.seguridad.CifradorCampos
uses sura.ab.pagoscompartidos.servicio.EmisorCupones
uses sura.ab.pagoscompartidos.servicio.LiquidacionService
uses sura.ab.pagoscompartidos.servicio.NotificacionService

/**
 * Arma los componentes de produccion. Lo unico compartido es el limitador de tasa hacia el SRE
 * (uno por instancia); el resto se crea por peticion y no guarda estado.
 * Si falta un secreto, la creacion falla y la peticion responde 500 (falla cerrada).
 */
class Componentes {
  static final var TIMEOUT_CONEXION_SRE_MS = 200
  static var _limitador : LimitadorTasa = null

  private construct() {
  }

  static function cifrador() : CifradorCampos {
    return new CifradorCampos(ConfiguracionPagosCompartidos.LlaveCifrado)
  }

  static function repositorio() : RepositorioGuidewire {
    return new RepositorioGuidewire(cifrador())
  }

  static function emisor(repo : RepositorioGuidewire) : EmisorCupones {
    var cliente = new SreHttpClient(ConfiguracionPagosCompartidos.SreUrl, ConfiguracionPagosCompartidos.SreApiKey,
        TIMEOUT_CONEXION_SRE_MS, ConfiguracionPagosCompartidos.SreTimeoutMs)
    return new EmisorCupones(repo, cliente, limitador())
  }

  static function liquidacionService() : LiquidacionService {
    var repo = repositorio()
    return new LiquidacionService(repo, emisor(repo))
  }

  static function notificacionService() : NotificacionService {
    return new NotificacionService(repositorio())
  }

  private static function limitador() : LimitadorTasa {
    if (_limitador == null) {
      _limitador = new LimitadorTasa(ConfiguracionPagosCompartidos.SreTasaPorInstancia)
    }
    return _limitador
  }
}
