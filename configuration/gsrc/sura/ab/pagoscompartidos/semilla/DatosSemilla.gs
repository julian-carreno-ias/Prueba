package sura.ab.pagoscompartidos.semilla

uses java.util.ArrayList
uses java.util.LinkedHashMap
uses java.util.List
uses java.util.Map
uses sura.ab.pagoscompartidos.dominio.Afiliado
uses sura.ab.pagoscompartidos.dominio.EstadoAfiliado
uses sura.ab.pagoscompartidos.dominio.EstadoLiquidacion
uses sura.ab.pagoscompartidos.dominio.EstadoPago
uses sura.ab.pagoscompartidos.dominio.Fechas
uses sura.ab.pagoscompartidos.dominio.Liquidacion
uses sura.ab.pagoscompartidos.dominio.RangoSalarial
uses sura.ab.pagoscompartidos.dominio.Servicio
uses sura.ab.pagoscompartidos.dominio.TipoAfiliado
uses sura.ab.pagoscompartidos.dominio.TipoCobro
uses sura.ab.pagoscompartidos.dominio.TipoServicio

/**
 * Filas de la seccion 4.1 del enunciado. Una sola fuente para el cargador de la base de
 * datos (CargadorDatosSemillaPlugin) y para las pruebas unitarias.
 */
class DatosSemilla {

  private construct() {
  }

  static function servicios() : List<Servicio> {
    return {
      new Servicio("890201", "Consulta de medicina general", TipoServicio.CONSULTA, 62000),
      new Servicio("903841", "Perfil lipidico", TipoServicio.EXAMEN, 48000),
      new Servicio("471200", "Colecistectomia por laparoscopia", TipoServicio.PROCEDIMIENTO, 6400000),
      new Servicio("S12101", "Dia de hospitalizacion en habitacion bipersonal", TipoServicio.HOSPITALIZACION, 780000),
      new Servicio("993510", "Vacuna contra la influenza", TipoServicio.PREVENTIVO, 38000)
    }
  }

  /** Afiliados en orden: cada cotizante aparece antes que sus beneficiarios. */
  static function afiliados() : List<Afiliado> {
    var porId = new LinkedHashMap<String, Afiliado>()
    agregar(porId, "AF-01", "CC", "52114877", "Lucia Romero Paz", TipoAfiliado.COTIZANTE, null, RangoSalarial.B, EstadoAfiliado.ACTIVO)
    agregar(porId, "AF-02", "CC", "1022334455", "Martin Gil Romero", TipoAfiliado.BENEFICIARIO, "AF-01", RangoSalarial.A, EstadoAfiliado.ACTIVO)
    agregar(porId, "AF-03", "TI", "1098765432", "Valentina Gil Romero", TipoAfiliado.BENEFICIARIO, "AF-01", RangoSalarial.B, EstadoAfiliado.ACTIVO)
    agregar(porId, "AF-04", "CC", "79881230", "Hernan Duque Sosa", TipoAfiliado.COTIZANTE, null, RangoSalarial.C, EstadoAfiliado.SUSPENDIDO)
    agregar(porId, "AF-05", "CC", "1033998877", "Paola Duque Mejia", TipoAfiliado.BENEFICIARIO, "AF-04", RangoSalarial.C, EstadoAfiliado.ACTIVO)
    agregar(porId, "AF-06", "CC", "41556782", "Rosa Elena Pinto", TipoAfiliado.COTIZANTE, null, RangoSalarial.A, EstadoAfiliado.ACTIVO)
    agregar(porId, "AF-07", "CC", "1001234987", "Camilo Ortiz Pinto", TipoAfiliado.BENEFICIARIO, "AF-06", RangoSalarial.B, EstadoAfiliado.ACTIVO)
    agregar(porId, "AF-08", "CC", "80456123", "Ivan Cardenas Lugo", TipoAfiliado.COTIZANTE, null, RangoSalarial.A, EstadoAfiliado.ACTIVO)
    return new ArrayList<Afiliado>(porId.values())
  }

  static function liquidaciones() : List<Liquidacion> {
    return {
      liquidacion("LQ-0001", "AF-07", "EV-3990", "903841", 1, "2025-12-15", 48000, TipoCobro.COPAGO, 5520, EstadoLiquidacion.VIGENTE, EstadoPago.PAGADO, "410019870021"),
      liquidacion("LQ-0002", "AF-02", "EV-5023", "903841", 1, "2026-03-04", 48000, TipoCobro.COPAGO, 8304, EstadoLiquidacion.VIGENTE, EstadoPago.PAGADO, "410020015507"),
      liquidacion("LQ-0003", "AF-02", "EV-7781", "471200", 1, "2026-11-10", 6400000, TipoCobro.COPAGO, 1107200, EstadoLiquidacion.VIGENTE, EstadoPago.PAGADO, "410020176630"),
      liquidacion("LQ-0004", "AF-02", "EV-7702", "471200", 1, "2026-10-20", 6400000, TipoCobro.COPAGO, 1107200, EstadoLiquidacion.ANULADA, EstadoPago.VENCIDO, "410020160418"),
      liquidacion("LQ-0005", "AF-07", "EV-5120", "471200", 1, "2026-02-11", 6400000, TipoCobro.COPAGO, 327000, EstadoLiquidacion.VIGENTE, EstadoPago.PAGADO, "410020009934"),
      liquidacion("LQ-0006", "AF-07", "EV-6602", "S12101", 4, "2026-07-03", 3120000, TipoCobro.COPAGO, 327000, EstadoLiquidacion.VIGENTE, EstadoPago.PAGADO, "410020087712"),
      liquidacion("LQ-0007", "AF-08", "EV-8001", "890201", 1, "2026-11-12", 62000, TipoCobro.CUOTA_MODERADORA, 4700, EstadoLiquidacion.VIGENTE, EstadoPago.PAGADO, "410020181145")
    }
  }

  private static function agregar(porId : Map<String, Afiliado>, id : String, tipoDoc : String, numeroDoc : String,
                                  nombre : String, tipo : TipoAfiliado, cotizanteId : String,
                                  rango : RangoSalarial, estado : EstadoAfiliado) {
    var cotizante = cotizanteId == null ? null : porId.get(cotizanteId)
    porId.put(id, new Afiliado(id, tipoDoc, numeroDoc, nombre, tipo, rango, estado, cotizante))
  }

  private static function liquidacion(id : String, afiliadoId : String, eventoId : String, codigoServicio : String,
                                      cantidad : int, fecha : String, valorServicio : int, tipoCobro : TipoCobro,
                                      valorCobro : int, estado : EstadoLiquidacion, estadoPago : EstadoPago,
                                      referencia : String) : Liquidacion {
    var l = new Liquidacion()
    l.Id = id
    l.AfiliadoId = afiliadoId
    l.EventoId = eventoId
    l.CodigoServicio = codigoServicio
    l.Cantidad = cantidad
    l.FechaServicio = Fechas.parsear(fecha)
    l.ValorServicio = valorServicio
    l.TipoCobro = tipoCobro
    l.ValorCobro = valorCobro
    l.Estado = estado
    l.EstadoPago = estadoPago
    l.ReferenciaCupon = referencia
    return l
  }
}
