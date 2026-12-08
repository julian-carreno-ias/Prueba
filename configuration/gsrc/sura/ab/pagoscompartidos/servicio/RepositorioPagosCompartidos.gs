package sura.ab.pagoscompartidos.servicio

uses java.util.Date
uses java.util.List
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

  /** Referencia unica de 12 digitos para el cupon SRE (texto). */
  function siguienteReferenciaCupon() : String

  /** PENDIENTE -> EMITIDO; false si el estado ya no era PENDIENTE (p. ej. llego PAGADO antes). */
  function marcarCuponEmitido(liquidacionId : String) : boolean

  /** Registra un intento fallido; proximo null = sin reintento automatico. */
  function programarReintento(liquidacionId : String, intentos : int, proximo : Date)

  /** Reserva emisiones PENDIENTES vencidas para que solo una instancia las procese. */
  function reservarEmisionesPendientes(ahora : Date, limite : int) : List<Liquidacion>
}
