/* Teste de integração: sobe o servidor local do Cloudflare (wrangler dev) e fala com ele por WebSocket e HTTP.
   Precisa de `npm install` (wrangler) e do Node 22 (WebSocket nativo); sem isso, é pulado. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const raiz = path.join(__dirname, '..');
const wrangler = path.join(raiz, 'node_modules', '.bin', 'wrangler');
const pular = !fs.existsSync(wrangler) || typeof WebSocket === 'undefined';
const PORTA = 8799;
const BASE = `http://127.0.0.1:${PORTA}`;
const WS = `ws://127.0.0.1:${PORTA}`;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const sufixo = Math.random().toString(36).slice(2, 8);
const tabuleiro = (n) => Array.from({ length: n * n }, (_, i) => 'aeiourstnlcdmp'[i % 14]);

async function esperar(cond, ms = 3000) {
  const fim = Date.now() + ms;
  while (Date.now() < fim) {
    const v = cond();
    if (v) return v;
    await dormir(25);
  }
  throw new Error('tempo esgotado esperando a condição');
}

/* Cliente de teste: guarda o id recebido e a última lista de pessoas. */
function cliente(sala, opcoes) {
  const ws = new WebSocket(`${WS}/api/sala/${sala}`, opcoes);
  const c = { ws, id: null, peers: [], fechou: null, abriu: false };
  ws.onopen = () => { c.abriu = true; };
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.t === 'hello') c.id = m.id;
    if (m.t === 'peers') c.peers = m.peers;
  };
  ws.onclose = (ev) => { c.fechou = ev.code; };
  c.enviar = (patch, extra) => ws.send(JSON.stringify({ t: 'presence', patch, ...extra }));
  c.de = (outro) => c.peers.find((p) => p.id === outro.id)?.presence;
  return c;
}
const juntar = async (sala) => { const c = cliente(sala); await esperar(() => c.id); return c; };

let proc;
let tmp;
test.before(async () => {
  if (pular) return;
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'letraco-teste-'));
  proc = spawn(wrangler, ['dev', '--port', String(PORTA), '--ip', '127.0.0.1', '--local', '--persist-to', tmp], { cwd: raiz, stdio: 'ignore' });
  for (let i = 0; i < 90; i++) {
    try {
      const r = await fetch(`${BASE}/api/ping`);
      if (r.ok) return;
    } catch { /* ainda subindo */ }
    await dormir(500);
  }
  throw new Error('o servidor local não subiu');
});
test.after(() => {
  if (proc) proc.kill();
  if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
});

test('ping e rotas desconhecidas', { skip: pular }, async () => {
  assert.deepStrictEqual(await (await fetch(`${BASE}/api/ping`)).json(), { app: 'letraco', ok: true });
  assert.strictEqual((await fetch(`${BASE}/api/qualquer`)).status, 404);
  assert.strictEqual((await fetch(`${BASE}/api/sala/abc`)).status, 426, 'sem WebSocket');
});

test('a página e o dicionário saem como arquivos estáticos', { skip: pular }, async () => {
  const html = await (await fetch(`${BASE}/`)).text();
  assert.match(html, /Letraço/);
  const r = await fetch(`${BASE}/data/dicionario_ptbr.json`, { method: 'HEAD' });
  assert.strictEqual(r.status, 200);
});

test('sala: duas pessoas se veem e trocam nome, partida e resultado', { skip: pular }, async () => {
  const sala = 'a-' + sufixo;
  const a = await juntar(sala);
  const b = await juntar(sala);
  await esperar(() => a.peers.length === 2 && b.peers.length === 2);
  assert.notStrictEqual(a.id, b.id);

  a.enviar({ n: 'Ana' });
  await esperar(() => b.de(a)?.n === 'Ana');

  const g = { id: Date.now(), size: 5, secs: 60, dd: true, c: tabuleiro(5) };
  a.enviar({ g });
  await esperar(() => b.de(a)?.g?.id === g.id);
  assert.deepStrictEqual(b.de(a).g.c, g.c);

  b.enviar({ n: 'Beto', r: { id: g.id, f: ['CASA', 'BOLA'] } });
  await esperar(() => a.de(b)?.r?.f.length === 2);
  assert.strictEqual(a.de(b).n, 'Beto');

  b.enviar({ r: null }); // null apaga o campo
  await esperar(() => a.de(b)?.r === undefined);

  a.ws.close();
  await esperar(() => b.peers.length === 1);
  b.ws.close();
});

test('sala: dados inválidos são ignorados e o nome é limpo', { skip: pular }, async () => {
  const sala = 'b-' + sufixo;
  const a = await juntar(sala);
  const b = await juntar(sala);
  await esperar(() => b.peers.length === 2);

  a.enviar({ n: '<script>alerta()</script>12345678', g: { id: 1, size: 4, secs: 90, dd: false, c: ['a'] }, x: 'campo desconhecido', r: { id: 1, f: ['minuscula'] } });
  await esperar(() => b.de(a)?.n);
  const p = b.de(a);
  assert.ok(!/[<>]/.test(p.n) && p.n.length <= 12, `nome limpo: ${p.n}`);
  assert.strictEqual(p.g, undefined, 'tabuleiro com tamanho errado');
  assert.strictEqual(p.r, undefined, 'resultado em minúsculas');
  assert.strictEqual(p.x, undefined, 'campo desconhecido');

  a.ws.send('isto não é JSON');
  a.ws.send(JSON.stringify({ t: 'outra-coisa' }));
  a.enviar({ n: 'Depois' });
  await esperar(() => b.de(a)?.n === 'Depois', 3000); // a sala continua funcionando
  a.ws.close(); b.ws.close();
});

test('sala: quem reconecta com o estado completo (replace) reaparece igual', { skip: pular }, async () => {
  const sala = 'c-' + sufixo;
  const a = await juntar(sala);
  const b = await juntar(sala);
  await esperar(() => a.peers.length === 2);
  b.enviar({ n: 'Beto' });
  await esperar(() => a.de(b)?.n === 'Beto');
  b.enviar({ n: 'Novo', r: { id: 1, f: ['SOL'] } }, { replace: true });
  await esperar(() => a.de(b)?.r?.f[0] === 'SOL');
  b.enviar({ n: 'Só nome' }, { replace: true });
  await esperar(() => a.de(b)?.n === 'Só nome');
  assert.strictEqual(a.de(b).r, undefined, 'replace descarta o que não foi reenviado');
  a.ws.close(); b.ws.close();
});

test('salas diferentes não se enxergam', { skip: pular }, async () => {
  const a = await juntar('d1-' + sufixo);
  const b = await juntar('d2-' + sufixo);
  a.enviar({ n: 'Ana' });
  await esperar(() => a.peers.length === 1);
  await dormir(300);
  assert.strictEqual(b.peers.length, 1);
  assert.strictEqual(b.peers[0].id, b.id);
  a.ws.close(); b.ws.close();
});

test('sala cheia: a 13ª pessoa é recusada com o código 4001', { skip: pular }, async () => {
  const sala = 'e-' + sufixo;
  const dentro = [];
  for (let i = 0; i < 12; i++) dentro.push(await juntar(sala));
  const extra = cliente(sala);
  let aviso = false;
  extra.ws.addEventListener('message', (ev) => { if (JSON.parse(ev.data).t === 'cheia') aviso = true; });
  await esperar(() => aviso);
  assert.strictEqual(extra.id, null, 'quem foi recusado não recebe um lugar na sala');
  assert.strictEqual(dentro[0].fechou, null, 'quem já estava continua conectado');
  assert.strictEqual(dentro[0].peers.length, 12, 'e a sala continua com 12 pessoas');
  extra.ws.close();
  dentro.forEach((c) => c.ws.close());
});

test('sala: mensagens demais derrubam a conexão (limite de ritmo)', { skip: pular }, async () => {
  const a = await juntar('f-' + sufixo);
  for (let i = 0; i < 80; i++) a.enviar({ n: 'x' + i });
  await esperar(() => a.fechou !== null, 4000);
  assert.strictEqual(a.fechou, 4008);
});

test('sala: origem de outro site é recusada', { skip: pular }, async () => {
  const status = await new Promise((resolve, reject) => {
    const req = http.request(`${BASE}/api/sala/g-${sufixo}`, {
      headers: {
        Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13',
        'Sec-WebSocket-Key': Buffer.from('0123456789abcdef').toString('base64'), Origin: 'https://outro-site.example',
      },
    });
    req.on('response', (res) => { resolve(res.statusCode); res.resume(); });
    req.on('upgrade', (res, socket) => { socket.destroy(); resolve(101); });
    req.on('error', reject);
    req.end();
  });
  assert.strictEqual(status, 403);
});

const enviarPontos = (corpo) => fetch(`${BASE}/api/ranking`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
const topo = async (z) => (await (await fetch(`${BASE}/api/ranking?z=${z}`)).json()).top;

test('ranking: guarda a melhor rodada de cada jogador, em ordem, sem diminuir', { skip: pular }, async () => {
  const id1 = 'jogador-1-' + sufixo, id2 = 'jogador-2-' + sufixo;
  const nome1 = 'Ana' + sufixo.slice(0, 3), nome2 = 'Beto' + sufixo.slice(0, 3);
  assert.strictEqual((await enviarPontos({ id: id1, n: nome1, z: 6, s: 400 })).status, 200);
  assert.strictEqual((await enviarPontos({ id: id2, n: nome2, z: 6, s: 900 })).status, 200);
  let t = await topo(6);
  const i1 = t.findIndex((x) => x.n === nome1), i2 = t.findIndex((x) => x.n === nome2);
  assert.ok(i2 >= 0 && i1 >= 0 && i2 < i1, 'quem tem mais pontos vem antes');

  await dormir(3200); // intervalo mínimo entre envios do mesmo jogador
  assert.strictEqual((await enviarPontos({ id: id1, n: nome1, z: 6, s: 100 })).status, 200);
  t = await topo(6);
  assert.strictEqual(t.find((x) => x.n === nome1).s, 400, 'pontuação menor não substitui a melhor');
  await dormir(3200);
  assert.strictEqual((await enviarPontos({ id: id1, n: nome1, z: 6, s: 1500 })).status, 200);
  t = await topo(6);
  assert.strictEqual(t.find((x) => x.n === nome1).s, 1500);
  assert.ok(!('id' in t[0]), 'o código do jogador não é divulgado');
});

test('ranking: recusa pontuação impossível, código inválido, tamanho inválido e envio em rajada', { skip: pular }, async () => {
  const id = 'jogador-3-' + sufixo;
  assert.strictEqual((await enviarPontos({ id, n: 'X', z: 4, s: 2501 })).status, 400, 'acima do teto do 4x4');
  assert.strictEqual((await enviarPontos({ id, n: 'X', z: 4, s: 0 })).status, 400);
  assert.strictEqual((await enviarPontos({ id, n: 'X', z: 4, s: 12.5 })).status, 400);
  assert.strictEqual((await enviarPontos({ id, n: 'X', z: 7, s: 10 })).status, 400);
  assert.strictEqual((await enviarPontos({ id: 'curto', n: 'X', z: 4, s: 10 })).status, 400);
  assert.strictEqual((await fetch(`${BASE}/api/ranking?z=9`)).status, 400);
  assert.strictEqual((await enviarPontos({ id, n: 'Nome<b>Longo</b>Demais', z: 4, s: 50 })).status, 200);
  assert.strictEqual((await enviarPontos({ id, n: 'X', z: 4, s: 60 })).status, 429, 'segundo envio em menos de 3 s');
  const t = await topo(4);
  const meu = t.find((x) => x.s === 50);
  if (meu) assert.ok(!/[<>]/.test(meu.n) && meu.n.length <= 12);
});
