package sura.ab.pagoscompartidos.servicio

uses sura.ab.pagoscompartidos.dominio.EstadoPago

/**
 * Caso de uso POST /recaudo/notificaciones (la firma ya fue validada por el servlet).
 *
 * Se procesa dentro de la peticion: con el indice unico sobre la referencia como texto la
 * busqueda toma ~1 ms (log 07:21:03 del incidente), y responder rapido evita los reintentos
 * del SRE a los 3 s que amplificaron el incidente.
 */
class NotificacionService {

  enum Resultado {
    /** El estado de pago cambio. */
    APLICADA,
    /** Notificacion repetida o fuera de orden (p. ej. VENCIDO despues de PAGADO): no cambia nada. */
    IGNORADA,
    /** No existe liquidacion con esa referencia. Se responde 200 para cortar los reintentos del SRE. */
    REFERENCIA_DESCONOCIDA
  }

  var _repositorio : RepositorioPagosCompartidos

  construct(repositorio : RepositorioPagosCompartidos) {
    _repositorio = repositorio
  }

  /**
   * @param referencia texto de 12 digitos
   * @param estado     PAGADO o VENCIDO
   */
  function registrar(referencia : String, estado : EstadoPago) : Resultado {
    var liquidacion = _repositorio.buscarPorReferencia(referencia)
    if (liquidacion == null) {
      return Resultado.REFERENCIA_DESCONOCIDA
    }
    var nuevo = _repositorio.cambiarEstadoPago(liquidacion.Id, estado)
    return nuevo == null ? Resultado.IGNORADA : Resultado.APLICADA
  }
}
