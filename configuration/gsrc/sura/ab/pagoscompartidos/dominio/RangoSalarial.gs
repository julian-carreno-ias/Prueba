package sura.ab.pagoscompartidos.dominio

/**
 * Valores 2026 por rango salarial (seccion 4.3 del enunciado).
 * El porcentaje de copago se guarda en "por mil" (11,5 % = 115) para calcular
 * con enteros y truncar al peso sin errores de punto flotante.
 */
enum RangoSalarial {
  A(4700, 115, 327000, 655000),
  B(18700, 173, 1311000, 2622000),
  C(49300, 230, 2622000, 5245000)

  var _cuotaModeradora : int
  var _copagoPorMil : int
  var _topePorEvento : int
  var _topeAnual : int

  private construct(cuotaModeradora : int, copagoPorMil : int, topePorEvento : int, topeAnual : int) {
    _cuotaModeradora = cuotaModeradora
    _copagoPorMil = copagoPorMil
    _topePorEvento = topePorEvento
    _topeAnual = topeAnual
  }

  property get CuotaModeradora() : int {
    return _cuotaModeradora
  }

  property get CopagoPorMil() : int {
    return _copagoPorMil
  }

  property get TopePorEvento() : int {
    return _topePorEvento
  }

  property get TopeAnual() : int {
    return _topeAnual
  }
}
