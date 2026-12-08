package sura.ab.pagoscompartidos.dominio

uses java.lang.Math

/**
 * Reglas de liquidacion del pago compartido (seccion 4.3 del enunciado).
 * Funcion pura: no consulta base de datos. Los acumulados de copago del evento y del
 * anio los calcula quien llama, dentro de la misma transaccion en que guarda.
 */
class CalculadoraPagoCompartido {

  private construct() {
  }

  /**
   * @param copagoAcumuladoEvento suma de copagos VIGENTES del afiliado en el mismo evento
   * @param copagoAcumuladoAnio   suma de copagos VIGENTES del afiliado en el anio de la fecha de servicio
   */
  static function calcular(afiliado : Afiliado, servicio : Servicio, cantidad : int,
                           copagoAcumuladoEvento : int, copagoAcumuladoAnio : int) : ResultadoCalculo {
    var valorServicio = servicio.Valor * cantidad

    if (not afiliado.TieneCobertura) {
      return new ResultadoCalculo(EstadoLiquidacion.RECHAZADA, MotivoRechazo.SIN_COBERTURA,
          TipoCobro.NINGUNO, valorServicio, 0, EstadoPago.NO_APLICA)
    }

    var rango = afiliado.RangoEfectivo

    if (servicio.Tipo == TipoServicio.CONSULTA) {
      // Cuota moderadora: fija por liquidacion (no se multiplica por cantidad), cotizantes y beneficiarios.
      return vigente(TipoCobro.CUOTA_MODERADORA, valorServicio, rango.CuotaModeradora)
    }

    if (generaCopago(servicio.Tipo)) {
      if (not afiliado.EsBeneficiario) {
        // El copago solo se cobra a beneficiarios.
        return vigente(TipoCobro.NINGUNO, valorServicio, 0)
      }
      return vigente(TipoCobro.COPAGO, valorServicio,
          copagoConTopes(valorServicio, rango, copagoAcumuladoEvento, copagoAcumuladoAnio))
    }

    // PREVENTIVO: no paga cuota moderadora ni copago.
    return vigente(TipoCobro.NINGUNO, valorServicio, 0)
  }

  static function generaCopago(tipo : TipoServicio) : boolean {
    return tipo == TipoServicio.EXAMEN or tipo == TipoServicio.PROCEDIMIENTO or tipo == TipoServicio.HOSPITALIZACION
  }

  /**
   * Copago = porcentaje del rango sobre el valor del servicio, truncado al peso,
   * limitado por el saldo del tope por evento y del tope anual (nunca negativo).
   */
  static function copagoConTopes(valorServicio : int, rango : RangoSalarial,
                                 acumuladoEvento : int, acumuladoAnio : int) : int {
    // long en el producto: 6.400.000 x 30 x 230 desborda un int.
    var copago = ((valorServicio as long) * rango.CopagoPorMil / 1000) as int
    var saldoEvento = Math.max(0, rango.TopePorEvento - acumuladoEvento)
    var saldoAnual = Math.max(0, rango.TopeAnual - acumuladoAnio)
    return Math.min(copago, Math.min(saldoEvento, saldoAnual))
  }

  private static function vigente(tipoCobro : TipoCobro, valorServicio : int, valorCobro : int) : ResultadoCalculo {
    // Pago compartido 0 (servicio sin cobro o tope alcanzado): no hay cupon que pagar.
    var estadoPago = valorCobro > 0 ? EstadoPago.PENDIENTE : EstadoPago.NO_APLICA
    return new ResultadoCalculo(EstadoLiquidacion.VIGENTE, null, tipoCobro, valorServicio, valorCobro, estadoPago)
  }
}
