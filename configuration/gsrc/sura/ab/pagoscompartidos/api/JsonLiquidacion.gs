package sura.ab.pagoscompartidos.api

uses com.google.gson.GsonBuilder
uses java.util.LinkedHashMap
uses java.util.Map
uses sura.ab.pagoscompartidos.dominio.EstadoPago
uses sura.ab.pagoscompartidos.dominio.Fechas
uses sura.ab.pagoscompartidos.dominio.Liquidacion

/**
 * Representacion JSON de la liquidacion (contrato de la seccion 4.2). No incluye diagnostico
 * (no se guarda) ni datos del afiliado mas alla de su id.
 */
class JsonLiquidacion {

  private construct() {
  }

  static function aJson(l : Liquidacion) : String {
    var m = new LinkedHashMap<String, Object>()
    m.put("id", l.Id)
    m.put("afiliadoId", l.AfiliadoId)
    m.put("eventoId", l.EventoId)
    m.put("codigoServicio", l.CodigoServicio)
    m.put("cantidad", l.Cantidad)
    m.put("fechaServicio", Fechas.formatear(l.FechaServicio))
    m.put("estado", l.Estado.name())
    m.put("motivoRechazo", l.MotivoRechazo == null ? null : l.MotivoRechazo.name())
    m.put("tipoCobro", l.TipoCobro.name())
    m.put("valorServicio", l.ValorServicio)
    m.put("valorCobro", l.ValorCobro)
    m.put("estadoPago", l.EstadoPago.name())
    m.put("cupon", cupon(l))
    return aTexto(m)
  }

  static function aTexto(valor : Object) : String {
    return new GsonBuilder().serializeNulls().disableHtmlEscaping().create().toJson(valor)
  }

  private static function cupon(l : Liquidacion) : Map<String, Object> {
    // Solo se muestra un cupon que existe en el SRE: con PENDIENTE la IPS aun no puede cobrarlo.
    if (l.ReferenciaCupon == null or l.EstadoPago == EstadoPago.PENDIENTE or l.EstadoPago == EstadoPago.NO_APLICA) {
      return null
    }
    var c = new LinkedHashMap<String, Object>()
    c.put("referencia", l.ReferenciaCupon)
    c.put("fechaLimite", Fechas.formatear(l.FechaLimiteCupon))
    return c
  }
}
