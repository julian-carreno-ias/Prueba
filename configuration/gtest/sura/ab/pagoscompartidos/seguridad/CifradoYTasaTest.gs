package sura.ab.pagoscompartidos.seguridad

uses gw.testharness.RunLevel
uses gw.testharness.TestBase
uses java.util.Date
uses sura.ab.pagoscompartidos.dominio.Fechas
uses sura.ab.pagoscompartidos.dominio.ReglasCupon
uses sura.ab.pagoscompartidos.integracion.LimitadorTasa

/**
 * Proteccion de datos en almacenamiento y hacia el SRE, y limite de tasa hacia el SRE.
 */
@RunLevel(NONE)
class CifradoYTasaTest extends TestBase {
  static final var LLAVE = "llave-de-prueba-unitaria"

  // ---- cifrado de campos ----

  function testCifraYDescifra() {
    var c = new CifradorCampos(LLAVE)
    var cifrado = c.cifrar("1022334455")
    assertTrue(cifrado.startsWith("v1:"))
    assertFalse(cifrado.contains("1022334455"))
    assertEquals("1022334455", c.descifrar(cifrado))
  }

  function testMismoTextoCifraDistintoCadaVez() {
    var c = new CifradorCampos(LLAVE)
    assertFalse(c.cifrar("52114877") == c.cifrar("52114877"))
  }

  function testValorAlteradoSeRechaza() {
    var c = new CifradorCampos(LLAVE)
    var cifrado = c.cifrar("52114877")
    var alterado = cifrado.substring(0, cifrado.length() - 4) + (cifrado.endsWith("AAAA") ? "BBBB" : "AAAA")
    try {
      c.descifrar(alterado)
      fail("debia rechazar el valor alterado")
    } catch (e : java.lang.IllegalStateException) {
      // esperado
    }
  }

  function testOtraLlaveNoDescifra() {
    var cifrado = new CifradorCampos(LLAVE).cifrar("52114877")
    try {
      new CifradorCampos("otra-llave-distinta-123").descifrar(cifrado)
      fail("debia rechazar con otra llave")
    } catch (e : java.lang.IllegalStateException) {
      // esperado
    }
  }

  function testSinLlaveFallaCerrado() {
    try {
      new CifradorCampos(null)
      fail("debia fallar sin llave")
    } catch (e : java.lang.IllegalStateException) {
      // esperado
    }
  }

  function testValorSinCifrarSeLeeTalCual() {
    // Filas guardadas antes de activar el cifrado.
    assertEquals("52114877", new CifradorCampos(LLAVE).descifrar("52114877"))
  }

  // ---- datos hacia el SRE ----

  function testConceptoNoRevelaElServicio() {
    var concepto = ReglasCupon.concepto("LQ-1000")
    assertEquals("Pago compartido LQ-1000", concepto)
    assertTrue(concepto.length() <= 30)
  }

  function testNombrePagadorSeRecortaA60() {
    assertEquals(60, ReglasCupon.nombrePagador(repetir("x", 80)).length())
  }

  function testFechaLimiteNoSuperaCincoDias() {
    var hoy = Fechas.parsear("2026-12-08")
    assertEquals("2026-12-13", Fechas.formatear(ReglasCupon.fechaLimite(hoy, Fechas.parsear("2027-01-30"))))
    assertEquals("2026-12-10", Fechas.formatear(ReglasCupon.fechaLimite(hoy, Fechas.parsear("2026-12-10"))))
    // Servicio en el pasado: nunca antes de hoy.
    assertEquals("2026-12-08", Fechas.formatear(ReglasCupon.fechaLimite(hoy, Fechas.parsear("2026-12-01"))))
  }

  function testEsperaDeReintentoCreceHasta10Minutos() {
    assertEquals(15000 as long, ReglasCupon.esperaReintentoMs(1))
    assertEquals(30000 as long, ReglasCupon.esperaReintentoMs(2))
    assertEquals(600000 as long, ReglasCupon.esperaReintentoMs(20))
  }

  // ---- limitador de tasa ----

  function testLimitadorPermiteSoloLaTasaPorSegundo() {
    var l = new LimitadorTasa(3)
    var t = new Date().Time
    assertTrue(l.intentarAdquirirEn(t))
    assertTrue(l.intentarAdquirirEn(t))
    assertTrue(l.intentarAdquirirEn(t))
    assertFalse(l.intentarAdquirirEn(t))
    // Un segundo despues se recargan las fichas.
    assertTrue(l.intentarAdquirirEn(t + 1000))
  }

  private static function repetir(texto : String, veces : int) : String {
    var sb = new java.lang.StringBuilder()
    for (i in 0..|veces) {
      sb.append(texto)
    }
    return sb.toString()
  }
}
