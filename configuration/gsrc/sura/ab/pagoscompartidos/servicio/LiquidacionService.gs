package sura.ab.pagoscompartidos.servicio

uses sura.ab.pagoscompartidos.dominio.CalculadoraPagoCompartido
uses sura.ab.pagoscompartidos.dominio.Fechas
uses sura.ab.pagoscompartidos.dominio.Liquidacion

/**
 * Caso de uso POST /liquidaciones y GET /liquidaciones/{id}.
 */
class LiquidacionService {
  var _repositorio : RepositorioPagosCompartidos

  construct(repositorio : RepositorioPagosCompartidos) {
    _repositorio = repositorio
  }

  function liquidar(solicitud : SolicitudLiquidacion) : ResultadoLiquidar {
    // 1. Idempotencia: el portal reenvia hasta 2 veces con la misma llave si no recibe respuesta en 2 s.
    var previa = _repositorio.buscarPorIdempotencia(solicitud.CodigoIps, solicitud.LlaveIdempotencia)
    if (previa != null) {
      return respuestaParaRepetida(previa, solicitud)
    }

    var afiliado = _repositorio.buscarAfiliado(solicitud.AfiliadoId)
    if (afiliado == null) {
      return new ResultadoLiquidar(ResultadoLiquidar.Tipo.AFILIADO_NO_ENCONTRADO, null)
    }
    var servicio = _repositorio.buscarServicio(solicitud.CodigoServicio)
    if (servicio == null) {
      return new ResultadoLiquidar(ResultadoLiquidar.Tipo.SERVICIO_NO_ENCONTRADO, null)
    }

    // 2. Calculo y guardado en una sola transaccion serializada por afiliado (topes consistentes).
    var anio = Fechas.anio(solicitud.FechaServicio)
    var guardada = _repositorio.registrarLiquidacion(afiliado.Id, solicitud.EventoId, anio,
        \ acumuladoEvento : int, acumuladoAnio : int -> {
          var calculo = CalculadoraPagoCompartido.calcular(afiliado, servicio, solicitud.Cantidad,
              acumuladoEvento, acumuladoAnio)
          var nueva = new Liquidacion()
          nueva.AfiliadoId = afiliado.Id
          nueva.EventoId = solicitud.EventoId
          nueva.CodigoServicio = servicio.Codigo
          nueva.Cantidad = solicitud.Cantidad
          nueva.FechaServicio = solicitud.FechaServicio
          nueva.ValorServicio = calculo.ValorServicio
          nueva.TipoCobro = calculo.TipoCobro
          nueva.ValorCobro = calculo.ValorCobro
          nueva.Estado = calculo.Estado
          nueva.MotivoRechazo = calculo.MotivoRechazo
          nueva.EstadoPago = calculo.EstadoPago
          nueva.CodigoIps = solicitud.CodigoIps
          nueva.LlaveIdempotencia = solicitud.LlaveIdempotencia
          nueva.HashSolicitud = solicitud.HashSolicitud
          return nueva
        })

    // 3. Si otra instancia gano la carrera con la misma llave, el repositorio devuelve la suya.
    if (guardada.HashSolicitud != solicitud.HashSolicitud) {
      return new ResultadoLiquidar(ResultadoLiquidar.Tipo.CONFLICTO_IDEMPOTENCIA, null)
    }
    return new ResultadoLiquidar(ResultadoLiquidar.Tipo.CREADA, guardada)
  }

  function consultar(id : String) : Liquidacion {
    return _repositorio.buscarLiquidacion(id)
  }

  private function respuestaParaRepetida(previa : Liquidacion, solicitud : SolicitudLiquidacion) : ResultadoLiquidar {
    if (previa.HashSolicitud != solicitud.HashSolicitud) {
      return new ResultadoLiquidar(ResultadoLiquidar.Tipo.CONFLICTO_IDEMPOTENCIA, null)
    }
    return new ResultadoLiquidar(ResultadoLiquidar.Tipo.REPETIDA, previa)
  }
}
