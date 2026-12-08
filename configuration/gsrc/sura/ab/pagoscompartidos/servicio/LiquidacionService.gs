package sura.ab.pagoscompartidos.servicio

uses java.util.Date
uses sura.ab.pagoscompartidos.dominio.CalculadoraPagoCompartido
uses sura.ab.pagoscompartidos.dominio.EstadoPago
uses sura.ab.pagoscompartidos.dominio.Fechas
uses sura.ab.pagoscompartidos.dominio.Liquidacion
uses sura.ab.pagoscompartidos.dominio.ReglasCupon

/**
 * Caso de uso POST /liquidaciones y GET /liquidaciones/{id}.
 *
 * Patron "guardar primero, llamar despues": la liquidacion se guarda con su referencia de cupon y
 * una emision PENDIENTE programada; luego se intenta emitir con un tiempo maximo corto. Si la
 * instancia se reinicia entre los dos pasos, el reintento en segundo plano la retoma.
 */
class LiquidacionService {
  /** Si el intento en la peticion no llega, el reintento en segundo plano la retoma desde aqui. */
  static final var ESPERA_PRIMER_REINTENTO_MS = 15000

  var _repositorio : RepositorioPagosCompartidos
  var _emisor : EmisorCupones

  /** @param emisor null para no emitir cupones (pruebas de reglas). */
  construct(repositorio : RepositorioPagosCompartidos, emisor : EmisorCupones) {
    _repositorio = repositorio
    _emisor = emisor
  }

  construct(repositorio : RepositorioPagosCompartidos) {
    this(repositorio, null)
  }

  function liquidar(solicitud : SolicitudLiquidacion) : ResultadoLiquidar {
    // 1. Idempotencia: el portal reenvia hasta 2 veces con la misma llave si no recibe respuesta en 2 s.
    var previa = _repositorio.buscarPorIdempotencia(solicitud.CodigoIps, solicitud.LlaveIdempotencia)
    if (previa != null) {
      if (previa.HashSolicitud != solicitud.HashSolicitud) {
        return new ResultadoLiquidar(ResultadoLiquidar.Tipo.CONFLICTO_IDEMPOTENCIA, null)
      }
      // El reenvio del portal es una nueva oportunidad para emitir un cupon que quedo PENDIENTE.
      emitirSiFalta(previa)
      return new ResultadoLiquidar(ResultadoLiquidar.Tipo.REPETIDA, previa)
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
          if (ReglasCupon.requiereCupon(nueva)) {
            // La referencia se fija ANTES de llamar al SRE: todos los reintentos usan la misma.
            nueva.ReferenciaCupon = _repositorio.siguienteReferenciaCupon()
            nueva.FechaLimiteCupon = ReglasCupon.fechaLimite(Fechas.hoy(), solicitud.FechaServicio)
            nueva.ProximoIntentoEmision = new Date(java.lang.System.currentTimeMillis() + ESPERA_PRIMER_REINTENTO_MS)
          }
          return nueva
        })

    // 3. Si otra instancia gano la carrera con la misma llave, el repositorio devuelve la suya.
    if (guardada.HashSolicitud != solicitud.HashSolicitud) {
      return new ResultadoLiquidar(ResultadoLiquidar.Tipo.CONFLICTO_IDEMPOTENCIA, null)
    }

    // 4. Un intento corto de emision; si no alcanza, queda PENDIENTE para el reintento.
    if (_emisor != null and guardada.EstadoPago == EstadoPago.PENDIENTE) {
      _emisor.intentarEmitir(guardada, afiliado)
    }
    return new ResultadoLiquidar(ResultadoLiquidar.Tipo.CREADA, guardada)
  }

  function consultar(id : String) : Liquidacion {
    return _repositorio.buscarLiquidacion(id)
  }

  private function emitirSiFalta(l : Liquidacion) {
    if (_emisor != null and l.EstadoPago == EstadoPago.PENDIENTE) {
      _emisor.intentarEmitir(l, _repositorio.buscarAfiliado(l.AfiliadoId))
    }
  }
}
