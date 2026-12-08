package sura.ab.pagoscompartidos.semilla

uses gw.api.database.Query
uses gw.api.server.AvailabilityLevel
uses gw.api.startable.IStartablePlugin
uses gw.api.startable.StartablePluginCallbackHandler
uses gw.api.startable.StartablePluginState
uses java.util.HashMap
uses sura.ab.pagoscompartidos.config.Componentes
uses sura.ab.pagoscompartidos.seguridad.CifradorCampos
uses sura.suite.gw.log.util.LoggerFactory

/**
 * Carga las filas de la seccion 4.1 (DatosSemilla) al arrancar el servidor, solo si la tabla de
 * afiliados esta vacia: es idempotente y seguro con 3 instancias (la que llegue segunda no
 * encuentra la tabla vacia o falla por PublicID duplicado y no hace nada).
 */
@gw.api.server.Availability(AvailabilityLevel.MULTIUSER)
class CargadorDatosSemillaPlugin implements IStartablePlugin {
  var _estado = StartablePluginState.Stopped

  override function start(callbackHandler : StartablePluginCallbackHandler, isRunning : boolean) {
    _estado = StartablePluginState.Started
    callbackHandler.execute(\ -> {
      try {
        cargarSiFalta(Componentes.cifrador())
      } catch (e : java.lang.Exception) {
        // Sin el mensaje: podria contener datos de las filas.
        LoggerFactory.getIntegrationLogger().warn("pagoscompartidos: semilla no cargada (" + e.Class.Name + ")")
      }
    })
  }

  override function stop(isRunning : boolean) {
    _estado = StartablePluginState.Stopped
  }

  override property get State() : StartablePluginState {
    return _estado
  }

  /** Documento y nombre se guardan cifrados (Ley 1581). */
  function cargarSiFalta(cifrador : CifradorCampos) {
    if (not Query.make(Afiliado_Ext).select().Empty) {
      return
    }
    gw.transaction.Transaction.runWithNewBundle(\ bundle -> {
      var servicios = new HashMap<String, ServicioSalud_Ext>()
      for (s in DatosSemilla.servicios()) {
        var e = new ServicioSalud_Ext(bundle)
        e.Codigo = s.Codigo
        e.Nombre = s.Nombre
        e.Tipo = TipoServicio_Ext.get(s.Tipo.name())
        e.Valor = s.Valor
        servicios.put(s.Codigo, e)
      }

      // DatosSemilla.afiliados() devuelve cada cotizante antes que sus beneficiarios.
      var afiliados = new HashMap<String, Afiliado_Ext>()
      for (a in DatosSemilla.afiliados()) {
        var e = new Afiliado_Ext(bundle)
        e.PublicID = a.Id
        e.TipoDocumento = TipoDocumentoAfiliado_Ext.get(a.TipoDocumento)
        e.NumeroDocumento = cifrador.cifrar(a.NumeroDocumento)
        e.Nombre = cifrador.cifrar(a.Nombre)
        e.Tipo = TipoAfiliado_Ext.get(a.Tipo.name())
        e.Rango = RangoSalarial_Ext.get(a.Rango.name())
        e.Estado = EstadoAfiliado_Ext.get(a.Estado.name())
        e.ContadorLiquidaciones = 0
        if (a.Cotizante != null) {
          e.CotizanteId = a.Cotizante.Id
        }
        afiliados.put(a.Id, e)
      }

      for (l in DatosSemilla.liquidaciones()) {
        var e = new Liquidacion_Ext(bundle)
        e.PublicID = l.Id
        e.Afiliado = afiliados.get(l.AfiliadoId)
        e.EventoId = l.EventoId
        e.Servicio = servicios.get(l.CodigoServicio)
        e.Cantidad = l.Cantidad
        e.FechaServicio = l.FechaServicio
        e.ValorServicio = l.ValorServicio
        e.TipoCobro = TipoCobro_Ext.get(l.TipoCobro.name())
        e.ValorCobro = l.ValorCobro
        e.Estado = EstadoLiquidacion_Ext.get(l.Estado.name())
        e.EstadoPago = EstadoPago_Ext.get(l.EstadoPago.name())
        e.ReferenciaCupon = l.ReferenciaCupon
      }
    }, "su")
    LoggerFactory.getIntegrationLogger().info("pagoscompartidos: datos semilla cargados")
  }
}
