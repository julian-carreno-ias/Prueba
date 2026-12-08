package sura.ab.pagoscompartidos.integracion

uses gw.api.server.AvailabilityLevel
uses gw.api.startable.IStartablePlugin
uses gw.api.startable.StartablePluginCallbackHandler
uses gw.api.startable.StartablePluginState
uses java.util.Date
uses java.util.concurrent.Executors
uses java.util.concurrent.ScheduledExecutorService
uses java.util.concurrent.TimeUnit
uses sura.ab.pagoscompartidos.config.Componentes
uses sura.suite.gw.log.util.LoggerFactory

/**
 * Reintento en segundo plano de las emisiones de cupon PENDIENTES (SRE caido, lento, sin cupo del
 * limitador, o instancia reiniciada entre guardar y emitir). Corre en las 3 instancias: cada
 * liquidacion se reserva en la base antes de procesarla, y aun si dos la emitieran, la misma
 * referencia hace que el SRE responda 409 y no se duplique el cupon.
 */
@gw.api.server.Availability(AvailabilityLevel.MULTIUSER)
class ReintentoCuponesPlugin implements IStartablePlugin {
  static final var LOG = LoggerFactory.getIntegrationLogger()
  static final var CADA_SEGUNDOS = 10
  static final var LOTE = 20

  var _estado = StartablePluginState.Stopped
  var _programador : ScheduledExecutorService

  override function start(callbackHandler : StartablePluginCallbackHandler, isRunning : boolean) {
    _estado = StartablePluginState.Started
    _programador = Executors.newSingleThreadScheduledExecutor()
    _programador.scheduleWithFixedDelay(\ -> {
      try {
        callbackHandler.execute(\ -> procesar())
      } catch (e : java.lang.Throwable) {
        LOG.warn("pagoscompartidos reintento error=" + e.Class.Name)
      }
    }, CADA_SEGUNDOS, CADA_SEGUNDOS, TimeUnit.SECONDS)
  }

  override function stop(isRunning : boolean) {
    _estado = StartablePluginState.Stopped
    if (_programador != null) {
      _programador.shutdownNow()
    }
  }

  override property get State() : StartablePluginState {
    return _estado
  }

  function procesar() {
    var repo = Componentes.repositorio()
    var emisor = Componentes.emisor(repo)
    var pendientes = repo.reservarEmisionesPendientes(new Date(), LOTE)
    for (l in pendientes) {
      var resultado : sura.ab.pagoscompartidos.dominio.EstadoPago = emisor.intentarEmitir(l, repo.buscarAfiliado(l.AfiliadoId))
      LOG.info("pagoscompartidos reintento id=" + l.Id + " intento=" + String.valueOf(l.IntentosEmision) + " estadoPago=" + resultado.name())
    }
  }
}
