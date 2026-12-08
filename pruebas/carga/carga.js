// Prueba de carga ligera de POST /liquidaciones (el endpoint mas exigido: 300/min en hora pico).
// Uso: node pruebas/carga/carga.js [porMinuto=300] [segundos=60]
// Requiere el servicio arriba (iniciar-servicio.ps1) y, opcionalmente, el simulador del SRE.
const http = require('http');
const fs = require('fs');
const path = require('path');

const porMinuto = +(process.argv[2] || 300);
const segundos = +(process.argv[3] || 60);
const url = process.env.PC_URL || 'http://localhost:8280/ab/service/liquidaciones';
const token = process.env.PC_TOKEN_PORTAL || 'token-portal-local';
const afiliados = ['AF-01', 'AF-02', 'AF-03', 'AF-07'];
const servicios = ['890201', '903841', '993510'];
const corrida = Date.now().toString(36);
const tiempos = [];
const codigos = {};
let enviadas = 0;
let terminadas = 0;

function uuid() {
  return require('crypto').randomUUID ? require('crypto').randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => ((Math.random() * 16) | 0).toString(16));
}

function una(i) {
  const cuerpo = JSON.stringify({
    afiliadoId: afiliados[i % afiliados.length], codigoServicio: servicios[i % servicios.length], cantidad: 1,
    eventoId: `EV-CARGA-${corrida}-${i}`, fechaServicio: '2027-01-15', codigoIps: 'IPS-0231', diagnosticoCie10: 'J06.9',
  });
  const inicio = process.hrtime.bigint();
  enviadas++;
  const req = http.request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'Idempotency-Key': uuid(), 'Content-Length': Buffer.byteLength(cuerpo) },
  }, (res) => {
    res.resume();
    res.on('end', () => fin(inicio, res.statusCode));
  });
  req.on('error', () => fin(inicio, 'ERROR'));
  req.end(cuerpo);
}

function fin(inicio, codigo) {
  tiempos.push(Number(process.hrtime.bigint() - inicio) / 1e6);
  codigos[codigo] = (codigos[codigo] || 0) + 1;
  if (++terminadas === total) informe();
}

function percentil(p) {
  const o = [...tiempos].sort((a, b) => a - b);
  return o[Math.min(o.length - 1, Math.ceil((p / 100) * o.length) - 1)].toFixed(1);
}

function informe() {
  const r = {
    fecha: new Date().toISOString(), url, porMinuto, segundos, solicitudes: total, codigos,
    p50_ms: percentil(50), p95_ms: percentil(95), p99_ms: percentil(99), max_ms: Math.max(...tiempos).toFixed(1),
  };
  console.log(JSON.stringify(r, null, 2));
  const dir = path.join(__dirname, '..', '..', 'resultado');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `carga-${corrida}.json`), JSON.stringify(r, null, 2));
}

const total = Math.round((porMinuto * segundos) / 60);
const intervalo = 60000 / porMinuto;
let i = 0;
const t = setInterval(() => {
  una(i++);
  if (i >= total) clearInterval(t);
}, intervalo);
