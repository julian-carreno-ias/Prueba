package sura.ab.pagoscompartidos.servicio

uses java.util.ArrayList
uses java.util.List
uses sura.ab.pagoscompartidos.dominio.Afiliado
uses sura.ab.pagoscompartidos.dominio.EstadoPago
uses sura.ab.pagoscompartidos.dominio.Fechas
uses sura.ab.pagoscompartidos.dominio.Liquidacion
uses sura.ab.pagoscompartidos.dominio.Servicio
uses sura.ab.pagoscompartidos.dominio.TransicionEstadoPago
uses sura.ab.pagoscompartidos.semilla.DatosSemilla

/**
 * Doble de prueba del repositorio, cargado con los datos de la seccion 4.1.
 * Reproduce las reglas de suma de RepositorioGuidewire (solo VIGENTES y COPAGO).
 */
class RepositorioEnMemoria implements RepositorioPagosCompartidos {
  var _afiliados : List<Afiliado> = DatosSemilla.afiliados()
  var _servicios : List<Servicio> = DatosSemilla.servicios()
  var _liquidaciones : List<Liquidacion> as readonly Liquidaciones = DatosSemilla.liquidaciones()
  var _secuencia = 1000

  function agregar(l : Liquidacion) {
    _liquidaciones.add(l)
  }

  function agregarServicio(s : Servicio) {
    _servicios.add(s)
  }

  override function buscarAfiliado(id : String) : Afiliado {
    return _afiliados.firstWhere(\ a -> a.Id == id)
  }

  override function buscarServicio(codigo : String) : Servicio {
    return _servicios.firstWhere(\ s -> s.Codigo == codigo)
  }

  override function buscarLiquidacion(id : String) : Liquidacion {
    return _liquidaciones.firstWhere(\ l -> l.Id == id)
  }

  override function buscarPorIdempotencia(codigoIps : String, llave : String) : Liquidacion {
    return _liquidaciones.firstWhere(\ l -> l.CodigoIps == codigoIps and l.LlaveIdempotencia == llave)
  }

  override function buscarPorReferencia(referencia : String) : Liquidacion {
    return _liquidaciones.firstWhere(\ l -> l.ReferenciaCupon == referencia)
  }

  override function registrarLiquidacion(afiliadoId : String, eventoId : String, anio : int,
                                         construir : block(acumuladoEvento : int, acumuladoAnio : int) : Liquidacion) : Liquidacion {
    var evento = 0
    var enAnio = 0
    for (l in _liquidaciones) {
      if (l.AfiliadoId == afiliadoId and l.CuentaParaTopes) {
        if (l.EventoId == eventoId) {
          evento += l.ValorCobro
        }
        if (Fechas.anio(l.FechaServicio) == anio) {
          enAnio += l.ValorCobro
        }
      }
    }
    var nueva = construir(evento, enAnio)
    var existente = buscarPorIdempotencia(nueva.CodigoIps, nueva.LlaveIdempotencia)
    if (existente != null) {
      return existente
    }
    _secuencia++
    nueva.Id = "LQ-" + _secuencia
    _liquidaciones.add(nueva)
    return nueva
  }

  override function cambiarEstadoPago(liquidacionId : String, notificado : EstadoPago) : EstadoPago {
    var l = buscarLiquidacion(liquidacionId)
    var nuevo = TransicionEstadoPago.siguiente(l.EstadoPago, notificado)
    if (nuevo != null) {
      l.EstadoPago = nuevo
    }
    return nuevo
  }

  function cantidad() : int {
    return _liquidaciones.size()
  }
}
