package sura.ab.pagoscompartidos.integracion

/**
 * Puerto hacia el Sistema de Recaudo Empresarial. Implementaciones: SreHttpClient y dobles de prueba.
 */
interface ClienteSre {
  function emitir(solicitud : SolicitudCupon) : ResultadoEmision
}
