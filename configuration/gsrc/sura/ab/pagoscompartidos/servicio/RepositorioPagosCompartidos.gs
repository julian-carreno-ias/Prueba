package sura.ab.pagoscompartidos.servicio

uses sura.ab.pagoscompartidos.dominio.Afiliado
uses sura.ab.pagoscompartidos.dominio.EstadoPago
uses sura.ab.pagoscompartidos.dominio.Liquidacion
uses sura.ab.pagoscompartidos.dominio.Servicio

/**
 * Puerto de persistencia. Implementaciones: RepositorioGuidewire (produccion) y
 * RepositorioEnMemoria (pruebas unitarias, en gtest).
 */
interface RepositorioPagosCompartidos {

  function buscarAfiliado(id : String) : Afiliado

  function buscarServicio(codigo : String) : Servicio

  function buscarLiquidacion(id : String) : Liquidacion

  function buscarPorIdempotencia(codigoIps : String, llave : String) : Liquidacion

  /** La referencia es SIEMPRE texto de 12 digitos: nunca se busca como numero (ver INCIDENTE.md). */
  function buscarPorReferencia(referencia : String) : Liquidacion

  /**
   * Calcula y guarda una liquidacion de forma atomica y serializada por afiliado:
   * lee los copagos acumulados del evento y del anio, invoca construir y guarda el resultado
   * en la misma transaccion. Si otra instancia guardo antes una liquidacion con la misma
   * llave de idempotencia, devuelve esa en lugar de crear otra.
   */
  function registrarLiquidacion(afiliadoId : String, eventoId : String, anio : int,
                                construir : block(acumuladoEvento : int, acumuladoAnio : int) : Liquidacion) : Liquidacion

  /**
   * Aplica TransicionEstadoPago dentro de una transaccion.
   * @return el nuevo estado, o null si la notificacion no cambio nada.
   */
  function cambiarEstadoPago(liquidacionId : String, notificado : EstadoPago) : EstadoPago
}
