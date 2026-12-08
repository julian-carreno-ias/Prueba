package sura.ab.pagoscompartidos.servicio

uses java.util.Date
uses sura.ab.pagoscompartidos.dominio.Afiliado
uses sura.ab.pagoscompartidos.dominio.EstadoPago
uses sura.ab.pagoscompartidos.dominio.Liquidacion
uses sura.ab.pagoscompartidos.dominio.ReglasCupon
uses sura.ab.pagoscompartidos.integracion.ClienteSre
uses sura.ab.pagoscompartidos.integracion.LimitadorTasa
uses sura.ab.pagoscompartidos.integracion.ResultadoEmision
uses sura.ab.pagoscompartidos.integracion.SolicitudCupon

/**
 * Emite el cupon de una liquidacion PENDIENTE sin duplicar operaciones:
 *  - La referencia ya esta guardada antes de llamar al SRE: todo reintento usa la misma.
 *  - 201 y 409 (ya existia con los mismos datos) => EMITIDO.
 *  - 503, corte por tiempo o sin ficha del limitador => sigue PENDIENTE con reintento programado.
 *  - 400/422 => sigue PENDIENTE sin reintento automatico (revision manual).
 * Lo usan POST /liquidaciones (un intento corto) y el reintento en segundo plano.
 */
class EmisorCupones {
  var _repositorio : RepositorioPagosCompartidos
  var _sre : ClienteSre
  var _limitador : LimitadorTasa

  construct(repositorio : RepositorioPagosCompartidos, sre : ClienteSre, limitador : LimitadorTasa) {
    _repositorio = repositorio
    _sre = sre
    _limitador = limitador
  }

  /** @return el estado de pago resultante (la liquidacion recibida tambien queda actualizada). */
  function intentarEmitir(l : Liquidacion, afiliado : Afiliado) : EstadoPago {
    if (l.EstadoPago != EstadoPago.PENDIENTE or l.ReferenciaCupon == null) {
      return l.EstadoPago
    }
    var intento = (l.IntentosEmision == null ? 0 : l.IntentosEmision) + 1
    if (not _limitador.intentarAdquirir()) {
      // Sin cupo hacia el SRE: no cuenta como intento fallido.
      _repositorio.programarReintento(l.Id, intento - 1, ahoraMas(ReglasCupon.esperaReintentoMs(1)))
      return l.EstadoPago
    }

    var resultado = _sre.emitir(SolicitudCupon.desde(l, afiliado))
    if (resultado == ResultadoEmision.EMITIDO or resultado == ResultadoEmision.YA_EXISTIA) {
      if (_repositorio.marcarCuponEmitido(l.Id)) {
        l.EstadoPago = EstadoPago.EMITIDO
      } else {
        // Una notificacion (p. ej. PAGADO) llego antes que esta respuesta: se respeta su estado.
        l.EstadoPago = _repositorio.buscarLiquidacion(l.Id).EstadoPago
      }
    } else if (resultado == ResultadoEmision.NO_DISPONIBLE) {
      _repositorio.programarReintento(l.Id, intento, ahoraMas(ReglasCupon.esperaReintentoMs(intento)))
    } else {
      _repositorio.programarReintento(l.Id, intento, null)
    }
    l.IntentosEmision = intento
    return l.EstadoPago
  }

  private static function ahoraMas(ms : long) : Date {
    return new Date(java.lang.System.currentTimeMillis() + ms)
  }
}
