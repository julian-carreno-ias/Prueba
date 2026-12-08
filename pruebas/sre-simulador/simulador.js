// Simulador del SRE (seccion 4.2) sin dependencias. Uso: node pruebas/sre-simulador/simulador.js
// Variables: SRE_PUERTO (8090), SRE_API_KEY (api-key-sre-local), SRE_LATENCIA_MS (100),
//   SRE_PROB_503 (0), SRE_PROB_503_DESPUES (0: emite y luego responde 503),
//   SRE_SECRETO (secreto-sre-local), SRE_DESTINO (http://localhost:8280/ab/service/recaudo/notificaciones),
//   SRE_PROB_DUPLICADA (0), SRE_DESORDEN (0|1).
// Control: POST /control/pagar?referencia=..  /control/vencer?referencia=..
//          POST /control/mantenimiento?activo=1|0  (al salir envia en rafaga lo acumulado)
const http = require('http');
const crypto = require('crypto');

const cfg = {
  puerto: +(process.env.SRE_PUERTO || 8090),
  apiKey: process.env.SRE_API_KEY || 'api-key-sre-local',
  latencia: +(process.env.SRE_LATENCIA_MS || 100),
  prob503: +(process.env.SRE_PROB_503 || 0),
  prob503Despues: +(process.env.SRE_PROB_503_DESPUES || 0),
  secreto: process.env.SRE_SECRETO || 'secreto-sre-local',
  destino: process.env.SRE_DESTINO || 'http://localhost:8280/ab/service/recaudo/notificaciones',
  probDuplicada: +(process.env.SRE_PROB_DUPLICADA || 0),
  desorden: process.env.SRE_DESORDEN === '1',
};

const cupones = new Map(); // referencia -> cupon
let mantenimiento = false;
const cola = [];
let ventana = { inicio: Date.now(), cuenta: 0 };
let secuencia = 88000000;

function json(res, codigo, cuerpo) {
  const b = Buffer.from(JSON.stringify(cuerpo));
  res.writeHead(codigo, { 'Content-Type': 'application/json', 'Content-Length': b.length });
  res.end(b);
}

function leer(req) {
  return new Promise((ok) => {
    const partes = [];
    req.on('data', (c) => partes.push(c));
    req.on('end', () => ok(Buffer.concat(partes).toString('utf8')));
  });
}

function validar(c) {
  if (typeof c.referencia !== 'string' || !/^[0-9]{12}$/.test(c.referencia)) return 'referencia';
  if (!c.tipoDocumento || !c.numeroDocumento) return 'documento';
  if (!c.nombrePagador || c.nombrePagador.length > 60) return 'nombrePagador';
  if (!Number.isInteger(c.valor) || c.valor <= 0) return 'valor';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.fechaLimite || '')) return 'fechaLimite';
  if (!c.concepto || c.concepto.length > 30) return 'concepto';
  return null;
}

function mismosDatos(a, b) {
  return ['tipoDocumento', 'numeroDocumento', 'valor', 'fechaLimite'].every((k) => a[k] === b[k]);
}

async function emitir(req, res) {
  if (req.headers['x-api-key'] !== cfg.apiKey) return json(res, 401, { error: 'NO_AUTORIZADO' });
  const ahora = Date.now();
  if (ahora - ventana.inicio >= 1000) ventana = { inicio: ahora, cuenta: 0 };
  if (++ventana.cuenta > 10) return json(res, 429, { error: 'LIMITE_TASA' });
  await new Promise((r) => setTimeout(r, cfg.latencia));
  if (mantenimiento || Math.random() < cfg.prob503) return json(res, 503, { error: 'NO_DISPONIBLE' });

  let c;
  try { c = JSON.parse(await leer(req)); } catch (e) { return json(res, 400, { error: 'JSON_INVALIDO' }); }
  const error = validar(c);
  if (error) return json(res, 400, { error: 'CAMPO_INVALIDO', campo: error });

  const existente = cupones.get(c.referencia);
  if (existente) {
    if (mismosDatos(existente, c)) return json(res, 409, { cuponId: existente.cuponId, estado: existente.estado });
    return json(res, 422, { error: 'REFERENCIA_USADA' });
  }
  const cupon = { ...c, cuponId: 'C-' + (++secuencia), estado: 'EMITIDO' };
  cupones.set(c.referencia, cupon);
  console.log(`emitido referencia=${c.referencia} valor=${c.valor}`); // sin datos personales
  if (Math.random() < cfg.prob503Despues) return json(res, 503, { error: 'NO_DISPONIBLE' });
  return json(res, 201, { cuponId: cupon.cuponId, referencia: cupon.referencia, estado: cupon.estado });
}

function notificar(cupon, estado) {
  const n = {
    notificacionId: 'N-' + (++secuencia), cuponId: cupon.cuponId, referencia: cupon.referencia,
    estado, fechaEvento: new Date().toISOString(), valorPagado: estado === 'PAGADO' ? cupon.valor : 0,
  };
  cupon.estado = estado;
  cola.push(n);
  if (Math.random() < cfg.probDuplicada) cola.push(n);
  if (!mantenimiento) vaciar();
}

function vaciar() {
  const lote = cola.splice(0, cola.length);
  if (cfg.desorden) lote.reverse();
  lote.forEach((n) => enviar(n, 0));
}

function enviar(n, intento) {
  const cuerpo = JSON.stringify(n);
  const fecha = new Date().toISOString();
  const firma = crypto.createHmac('sha256', cfg.secreto).update(fecha + cuerpo, 'utf8').digest('hex');
  const req = http.request(cfg.destino, {
    method: 'POST', timeout: 3000,
    headers: { 'Content-Type': 'application/json', 'X-Sre-Fecha': fecha, 'X-Sre-Firma': firma, 'Content-Length': Buffer.byteLength(cuerpo) },
  }, (res) => {
    res.resume();
    console.log(`notificacion ${n.notificacionId} ref=${n.referencia} ${n.estado} -> ${res.statusCode}`);
    if (res.statusCode >= 500 && intento < 5) setTimeout(() => enviar(n, intento + 1), 1000 * 2 ** intento);
  });
  req.on('timeout', () => req.destroy(new Error('timeout')));
  req.on('error', () => { if (intento < 5) setTimeout(() => enviar(n, intento + 1), 1000 * 2 ** intento); });
  req.end(cuerpo);
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const ref = url.searchParams.get('referencia');
  if (req.method === 'POST' && url.pathname === '/sre/v2/cupones') return emitir(req, res);
  if (req.method === 'GET' && url.pathname === '/sre/v2/cupones') {
    const c = cupones.get(ref);
    return c ? json(res, 200, { cuponId: c.cuponId, referencia: c.referencia, estado: c.estado }) : json(res, 404, {});
  }
  if (req.method === 'POST' && (url.pathname === '/control/pagar' || url.pathname === '/control/vencer')) {
    const c = cupones.get(ref);
    if (!c) return json(res, 404, { error: 'NO_EXISTE' });
    notificar(c, url.pathname.endsWith('pagar') ? 'PAGADO' : 'VENCIDO');
    return json(res, 202, { encoladas: cola.length });
  }
  if (req.method === 'POST' && url.pathname === '/control/mantenimiento') {
    mantenimiento = url.searchParams.get('activo') === '1';
    if (!mantenimiento) vaciar();
    return json(res, 200, { mantenimiento });
  }
  json(res, 404, { error: 'RUTA' });
}).listen(cfg.puerto, () => console.log(`SRE simulado en http://localhost:${cfg.puerto}/sre/v2`));
