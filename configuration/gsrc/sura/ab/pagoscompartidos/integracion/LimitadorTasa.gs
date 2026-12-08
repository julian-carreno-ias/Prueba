package sura.ab.pagoscompartidos.integracion

uses java.lang.Math
uses java.util.concurrent.locks.ReentrantLock

/**
 * Cubeta de fichas por instancia. El SRE acepta 10 solicitudes/s de Ceiba Salud en total; con 3
 * instancias y 3 por instancia quedan 9/s sin coordinacion entre instancias. Si no hay ficha, la
 * emision no se intenta en la peticion: queda para el reintento en segundo plano.
 */
class LimitadorTasa {
  var _candado = new ReentrantLock()
  var _capacidad : double
  var _fichas : double
  var _porMs : double
  var _ultimo : long

  construct(porSegundo : int) {
    _capacidad = porSegundo
    _fichas = porSegundo
    _porMs = porSegundo / 1000.0
    _ultimo = java.lang.System.currentTimeMillis()
  }

  function intentarAdquirir() : boolean {
    return intentarAdquirirEn(java.lang.System.currentTimeMillis())
  }

  /** Visible para pruebas: recibe la hora actual. */
  function intentarAdquirirEn(ahoraMs : long) : boolean {
    _candado.lock()
    try {
      var transcurrido = ahoraMs - _ultimo
      if (transcurrido > 0) {
        _fichas = Math.min(_capacidad, _fichas + transcurrido * _porMs)
        _ultimo = ahoraMs
      }
      if (_fichas >= 1) {
        _fichas = _fichas - 1
        return true
      }
      return false
    } finally {
      _candado.unlock()
    }
  }
}
