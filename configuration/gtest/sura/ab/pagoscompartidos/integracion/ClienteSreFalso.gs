package sura.ab.pagoscompartidos.integracion

uses java.util.ArrayList
uses java.util.LinkedList
uses java.util.List

/**
 * Doble del SRE: devuelve los resultados programados en orden y guarda lo que se le envio.
 */
class ClienteSreFalso implements ClienteSre {
  var _respuestas = new LinkedList<ResultadoEmision>()
  var _recibidas : List<SolicitudCupon> as readonly Recibidas = new ArrayList<SolicitudCupon>()

  construct(respuestas : List<ResultadoEmision>) {
    _respuestas.addAll(respuestas)
  }

  override function emitir(solicitud : SolicitudCupon) : ResultadoEmision {
    _recibidas.add(solicitud)
    return _respuestas.Empty ? ResultadoEmision.EMITIDO : _respuestas.removeFirst()
  }
}
