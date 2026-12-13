const test = require('node:test');
const assert = require('node:assert');

const carregar = () => import('../src/validar.js');
const tab = (n) => Array.from({ length: n * n }, (_, i) => 'abcdefghijklmnopqrstuvwxyz'[i % 26]);

test('nome: tira caracteres de controle e sinais < >, corta em 12 letras e usa "Jogador" se ficar vazio', async () => {
  const { limpar, limparNome } = await carregar();
  assert.strictEqual(limpar('n', '  <b>Ana</b>\n'), 'bAna/b');
  assert.strictEqual(limpar('n', 'x'.repeat(40)).length, 12);
  assert.strictEqual(limparNome('   '), 'Jogador');
  assert.strictEqual(limparNome(42), 'Jogador');
  assert.strictEqual(limpar('n', 42), undefined);
});

test('partida: aceita o formato certo e reconstrói só os campos conhecidos', async () => {
  const { limpar } = await carregar();
  const g = { id: 1700000000000, size: 4, secs: 90, dd: true, c: tab(4), extra: 'lixo' };
  const r = limpar('g', g);
  assert.deepStrictEqual(Object.keys(r).sort(), ['c', 'dd', 'id', 'secs', 'size']);
  assert.ok(limpar('g', { ...g, c: [...tab(4).slice(0, 15), 'qu'] }), 'a casa "qu" é válida');
});

test('partida: recusa tabuleiro de tamanho errado, letras inválidas e tempos fora do limite', async () => {
  const { limpar } = await carregar();
  const g = { id: 1, size: 4, secs: 90, dd: false, c: tab(4) };
  assert.strictEqual(limpar('g', { ...g, size: 7 }), undefined);
  assert.strictEqual(limpar('g', { ...g, c: tab(5) }), undefined, 'letras demais para 4x4');
  assert.strictEqual(limpar('g', { ...g, c: [...tab(4).slice(0, 15), 'A'] }), undefined, 'maiúscula');
  assert.strictEqual(limpar('g', { ...g, c: [...tab(4).slice(0, 15), 'xy'] }), undefined);
  assert.strictEqual(limpar('g', { ...g, secs: 5 }), undefined);
  assert.strictEqual(limpar('g', { ...g, secs: 9999 }), undefined);
  assert.strictEqual(limpar('g', { ...g, id: 'x' }), undefined);
  assert.strictEqual(limpar('g', null), undefined);
});

test('resultado: só palavras em maiúsculas, com limite de quantidade e de tamanho', async () => {
  const { limpar } = await carregar();
  assert.deepStrictEqual(limpar('r', { id: 5, f: ['CASA', 'BOLA'], x: 1 }), { id: 5, f: ['CASA', 'BOLA'] });
  assert.strictEqual(limpar('r', { id: 5, f: ['casa'] }), undefined);
  assert.strictEqual(limpar('r', { id: 5, f: ['CA SA'] }), undefined);
  assert.strictEqual(limpar('r', { id: 5, f: Array(401).fill('CASA') }), undefined);
  assert.strictEqual(limpar('r', { id: 5, f: Array(300).fill('ABCDEFGHIJKLMNOP') }), undefined, 'passa de 3200 bytes');
  assert.strictEqual(limpar('x', 'qualquer'), undefined, 'campo desconhecido');
});

test('teto do ranking cobre os três tamanhos', async () => {
  const { TETO } = await carregar();
  assert.deepStrictEqual(Object.keys(TETO), ['4', '5', '6']);
  assert.ok(TETO[4] < TETO[5] && TETO[5] < TETO[6]);
});
