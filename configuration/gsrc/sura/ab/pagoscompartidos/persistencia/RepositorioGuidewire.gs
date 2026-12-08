package sura.ab.pagoscompartidos.persistencia

uses gw.api.database.Query
uses gw.api.database.Restriction
uses gw.transaction.Transaction
uses java.lang.Exception
uses sura.ab.pagoscompartidos.dominio.Afiliado
uses sura.ab.pagoscompartidos.dominio.EstadoAfiliado
uses sura.ab.pagoscompartidos.dominio.EstadoLiquidacion
uses sura.ab.pagoscompartidos.dominio.EstadoPago
uses sura.ab.pagoscompartidos.dominio.Fechas
uses sura.ab.pagoscompartidos.dominio.Liquidacion
uses sura.ab.pagoscompartidos.dominio.MotivoRechazo
uses sura.ab.pagoscompartidos.dominio.RangoSalarial
uses sura.ab.pagoscompartidos.dominio.Servicio
uses sura.ab.pagoscompartidos.dominio.TipoAfiliado
uses sura.ab.pagoscompartidos.dominio.TipoCobro
uses sura.ab.pagoscompartidos.dominio.TipoServicio
uses sura.ab.pagoscompartidos.dominio.TransicionEstadoPago
uses sura.ab.pagoscompartidos.servicio.RepositorioPagosCompartidos

/**
 * Persistencia sobre las entidades Afiliado_Ext, ServicioSalud_Ext y Liquidacion_Ext.
 *
 * Concurrencia (3 instancias sin afinidad): las escrituras usan el bloqueo optimista de
 * Guidewire (BeanVersion). Si dos transacciones modifican la misma fila, la segunda falla al
 * confirmar y se reintenta leyendo el estado nuevo.
 */
class RepositorioGuidewire implements RepositorioPagosCompartidos {
  static final var USUARIO_SISTEMA = "su"
  static final var MAX_INTENTOS = 3
  /** Maximo 26 caracteres (SequenceKey de Guidewire). */
  static final var SECUENCIA_LIQUIDACION = "PagoCompartidoLiq"
  /** Las filas semilla usan LQ-0001..LQ-0007; los ids nuevos arrancan despues. */
  static final var PRIMER_ID = 1000

  override function buscarAfiliado(id : String) : Afiliado {
    var e = entidadAfiliado(id)
    return e == null ? null : aAfiliado(e)
  }

  override function buscarServicio(codigo : String) : Servicio {
    var e = Query.make(ServicioSalud_Ext).compare("Codigo", Equals, codigo).select().AtMostOneRow
    return e == null ? null : new Servicio(e.Codigo, e.Nombre, TipoServicio.valueOf(e.Tipo.Code), e.Valor)
  }

  override function buscarLiquidacion(id : String) : Liquidacion {
    var e = entidadLiquidacion(id)
    return e == null ? null : aLiquidacion(e)
  }

  override function buscarPorIdempotencia(codigoIps : String, llave : String) : Liquidacion {
    var e = Query.make(Liquidacion_Ext)
        .compare("CodigoIps", Equals, codigoIps)
        .compare("LlaveIdempotencia", Equals, llave)
        .select().AtMostOneRow
    return e == null ? null : aLiquidacion(e)
  }

  override function buscarPorReferencia(referencia : String) : Liquidacion {
    // referencia es String: el bind es VARCHAR2 y usa el indice unico liq_ref_ux.
    var e = Query.make(Liquidacion_Ext).compare("ReferenciaCupon", Equals, referencia).select().AtMostOneRow
    return e == null ? null : aLiquidacion(e)
  }

  override function registrarLiquidacion(afiliadoId : String, eventoId : String, anio : int,
                                         construir : block(acumuladoEvento : int, acumuladoAnio : int) : Liquidacion) : Liquidacion {
    var intento = 1
    while (true) {
      var nueva : Liquidacion = null
      try {
        Transaction.runWithNewBundle(\ bundle -> {
          var afiliado = bundle.add(entidadAfiliado(afiliadoId))
          // Modificar la fila del afiliado serializa las liquidaciones concurrentes del mismo
          // afiliado: si otra transaccion confirma antes, esta falla y se recalculan los topes.
          afiliado.ContadorLiquidaciones = (afiliado.ContadorLiquidaciones == null ? 0 : afiliado.ContadorLiquidaciones) + 1

          nueva = construir(copagosDelEvento(afiliado, eventoId), copagosDelAnio(afiliado, anio))
          nueva.Id = siguienteId()

          var e = new Liquidacion_Ext(bundle)
          e.PublicID = nueva.Id
          e.Afiliado = afiliado
          e.EventoId = nueva.EventoId
          e.Servicio = Query.make(ServicioSalud_Ext).compare("Codigo", Equals, nueva.CodigoServicio).select().AtMostOneRow
          e.Cantidad = nueva.Cantidad
          e.FechaServicio = nueva.FechaServicio
          e.ValorServicio = nueva.ValorServicio
          e.TipoCobro = TipoCobro_Ext.get(nueva.TipoCobro.name())
          e.ValorCobro = nueva.ValorCobro
          e.Estado = EstadoLiquidacion_Ext.get(nueva.Estado.name())
          e.MotivoRechazo = nueva.MotivoRechazo == null ? null : MotivoRechazo_Ext.get(nueva.MotivoRechazo.name())
          e.EstadoPago = EstadoPago_Ext.get(nueva.EstadoPago.name())
          e.CodigoIps = nueva.CodigoIps
          e.LlaveIdempotencia = nueva.LlaveIdempotencia
          e.HashSolicitud = nueva.HashSolicitud
        }, USUARIO_SISTEMA)
        return nueva
      } catch (ex : Exception) {
        // Indice unico (CodigoIps, LlaveIdempotencia): otra instancia guardo la misma solicitud.
        if (nueva != null and nueva.LlaveIdempotencia != null) {
          var ganadora = buscarPorIdempotencia(nueva.CodigoIps, nueva.LlaveIdempotencia)
          if (ganadora != null) {
            return ganadora
          }
        }
        // Conflicto de version sobre el afiliado: reintentar con los acumulados nuevos.
        if (intento >= MAX_INTENTOS) {
          throw ex
        }
        intento++
      }
    }
  }

  override function cambiarEstadoPago(liquidacionId : String, notificado : EstadoPago) : EstadoPago {
    var intento = 1
    while (true) {
      var resultado : EstadoPago = null
      try {
        Transaction.runWithNewBundle(\ bundle -> {
          var e = bundle.add(entidadLiquidacion(liquidacionId))
          // La transicion se evalua sobre el estado leido en esta transaccion: si una notificacion
          // concurrente lo cambio, la confirmacion falla por version y se reevalua.
          resultado = TransicionEstadoPago.siguiente(EstadoPago.valueOf(e.EstadoPago.Code), notificado)
          if (resultado != null) {
            e.EstadoPago = EstadoPago_Ext.get(resultado.name())
          }
        }, USUARIO_SISTEMA)
        return resultado
      } catch (ex : Exception) {
        if (intento >= MAX_INTENTOS) {
          throw ex
        }
        intento++
      }
    }
  }

  // ---- consultas ----

  private function entidadAfiliado(id : String) : Afiliado_Ext {
    return Query.make(Afiliado_Ext).compare("PublicID", Equals, id).select().AtMostOneRow
  }

  private function entidadLiquidacion(id : String) : Liquidacion_Ext {
    return Query.make(Liquidacion_Ext).compare("PublicID", Equals, id).select().AtMostOneRow
  }

  /** Usa el indice liq_afi_evento_ix. */
  private function copagosDelEvento(afiliado : Afiliado_Ext, eventoId : String) : int {
    var q = Query.make(Liquidacion_Ext)
        .compare("Afiliado", Equals, afiliado)
        .compare("EventoId", Equals, eventoId)
        .compare("Estado", Equals, EstadoLiquidacion_Ext.TC_VIGENTE)
        .compare("TipoCobro", Equals, TipoCobro_Ext.TC_COPAGO)
    return sumarValorCobro(q)
  }

  /** Usa el indice liq_afi_fecha_ix: el anio va por fecha de servicio. */
  private function copagosDelAnio(afiliado : Afiliado_Ext, anio : int) : int {
    var q = Query.make(Liquidacion_Ext)
        .compare("Afiliado", Equals, afiliado)
        .compare("FechaServicio", GreaterThanOrEquals, Fechas.inicioDeAnio(anio))
        .compare("FechaServicio", LessThan, Fechas.inicioDeAnio(anio + 1))
        .compare("Estado", Equals, EstadoLiquidacion_Ext.TC_VIGENTE)
        .compare("TipoCobro", Equals, TipoCobro_Ext.TC_COPAGO)
    return sumarValorCobro(q)
  }

  /** Pocas filas por afiliado y anio: se suma en memoria. */
  private function sumarValorCobro(q : Restriction<Liquidacion_Ext>) : int {
    var total = 0
    for (l in q.select()) {
      total += l.ValorCobro
    }
    return total
  }

  private function siguienteId() : String {
    var numero = gw.api.system.database.SequenceUtil.next(PRIMER_ID, SECUENCIA_LIQUIDACION) as String
    while (numero.length() < 4) {
      numero = "0" + numero
    }
    return "LQ-" + numero
  }

  // ---- conversion entidad -> dominio ----

  private function aAfiliado(e : Afiliado_Ext) : Afiliado {
    var cotizante = e.CotizanteId == null ? null : buscarAfiliado(e.CotizanteId)
    return new Afiliado(e.PublicID, e.TipoDocumento.Code, e.NumeroDocumento, e.Nombre,
        TipoAfiliado.valueOf(e.Tipo.Code), RangoSalarial.valueOf(e.Rango.Code),
        EstadoAfiliado.valueOf(e.Estado.Code), cotizante)
  }

  private function aLiquidacion(e : Liquidacion_Ext) : Liquidacion {
    var l = new Liquidacion()
    l.Id = e.PublicID
    l.AfiliadoId = e.Afiliado.PublicID
    l.EventoId = e.EventoId
    l.CodigoServicio = e.Servicio.Codigo
    l.Cantidad = e.Cantidad
    l.FechaServicio = e.FechaServicio
    l.ValorServicio = e.ValorServicio
    l.TipoCobro = TipoCobro.valueOf(e.TipoCobro.Code)
    l.ValorCobro = e.ValorCobro
    l.Estado = EstadoLiquidacion.valueOf(e.Estado.Code)
    l.MotivoRechazo = e.MotivoRechazo == null ? null : MotivoRechazo.valueOf(e.MotivoRechazo.Code)
    l.EstadoPago = EstadoPago.valueOf(e.EstadoPago.Code)
    l.ReferenciaCupon = e.ReferenciaCupon
    l.FechaLimiteCupon = e.FechaLimiteCupon
    l.CodigoIps = e.CodigoIps
    l.LlaveIdempotencia = e.LlaveIdempotencia
    l.HashSolicitud = e.HashSolicitud
    return l
  }
}
